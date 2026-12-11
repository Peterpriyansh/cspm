package com.cspm.backened.aws;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.Rules.RuleEvaluationResult;
import com.cspm.backened.Rules.SecurityRuleEvaluator;
import com.cspm.backened.audit.AuditLogService;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountRepository;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;
import com.cspm.backened.scan.ScanHistory;
import com.cspm.backened.scan.ScanHistoryRepository;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.awscore.exception.AwsServiceException;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.cloudtrail.CloudTrailClient;
import software.amazon.awssdk.services.cloudtrail.model.DescribeTrailsResponse;
import software.amazon.awssdk.services.cloudtrail.model.GetTrailStatusRequest;
import software.amazon.awssdk.services.cloudtrail.model.GetTrailStatusResponse;
import software.amazon.awssdk.services.cloudtrail.model.Trail;
import software.amazon.awssdk.services.ec2.Ec2Client;
import software.amazon.awssdk.services.ec2.model.*;
import software.amazon.awssdk.services.ec2.model.Tag;
import software.amazon.awssdk.services.iam.IamClient;
import software.amazon.awssdk.services.iam.model.ListMfaDevicesRequest;
import software.amazon.awssdk.services.iam.model.ListMfaDevicesResponse;
import software.amazon.awssdk.services.iam.model.User;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.*;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class AwsFullScanService {

    private static final Logger log = LoggerFactory.getLogger(AwsFullScanService.class);

    private final AwsClientProvider awsClientProvider;
    private final AwsIdentityService awsIdentityService;
    private final CloudAccountRepository cloudAccountRepository;
    private final CloudResourceRepository cloudResourceRepository;
    private final FindingRepository findingRepository;
    private final ScanHistoryRepository scanHistoryRepository;
    private final List<SecurityRuleEvaluator> evaluators;
    private final AuditLogService auditLogService;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public AwsFullScanService(
            AwsClientProvider awsClientProvider,
            AwsIdentityService awsIdentityService,
            CloudAccountRepository cloudAccountRepository,
            CloudResourceRepository cloudResourceRepository,
            FindingRepository findingRepository,
            ScanHistoryRepository scanHistoryRepository,
            List<SecurityRuleEvaluator> evaluators,
            AuditLogService auditLogService,
            UserRepository userRepository) {
        this.awsClientProvider = awsClientProvider;
        this.awsIdentityService = awsIdentityService;
        this.cloudAccountRepository = cloudAccountRepository;
        this.cloudResourceRepository = cloudResourceRepository;
        this.findingRepository = findingRepository;
        this.scanHistoryRepository = scanHistoryRepository;
        this.evaluators = evaluators;
        this.auditLogService = auditLogService;
        this.userRepository = userRepository;
    }

    public record FullScanResult(
            Long scanId,
            String accountId,
            String status,
            int resourcesScanned,
            int findingsCount,
            String errorSummary,
            List<Finding> findings
    ) {}

    public FullScanResult runFullAwsScan(String userEmail, String targetRegion) {
        return runFullAwsScanForAccount(userEmail, null, targetRegion);
    }

    public FullScanResult runFullAwsScanForAccount(String userEmail, Long cloudAccountId, String targetRegion) {
        LocalDateTime startTime = LocalDateTime.now();

        user currentUser = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new RuntimeException("Authenticated user not found: " + userEmail));

        // 1. Resolve CloudAccount
        CloudAccount cloudAccount;
        if (cloudAccountId != null) {
            cloudAccount = cloudAccountRepository.findByIdAndOwner(cloudAccountId, currentUser)
                    .orElseThrow(() -> new RuntimeException("Cloud account not found or access denied"));
        } else {
            List<CloudAccount> accounts = cloudAccountRepository.findByOwner(currentUser);
            if (!accounts.isEmpty()) {
                cloudAccount = accounts.stream()
                        .filter(a -> "CONNECTED".equalsIgnoreCase(a.getStatus()))
                        .sorted(java.util.Comparator
                                .comparing(CloudAccount::getLastValidatedAt,
                                        java.util.Comparator.nullsLast(java.util.Comparator.reverseOrder()))
                                .thenComparing(CloudAccount::getId,
                                        java.util.Comparator.nullsLast(java.util.Comparator.reverseOrder())))
                        .findFirst()
                        .orElse(accounts.get(0));
            } else {
                // Auto-discover local account if configured AWS CLI profile / credentials are valid
                AwsIdentityService.IdentityInfo idInfo = awsIdentityService.getCallerIdentity(null, targetRegion);
                if (!idInfo.connected()) {
                    throw new RuntimeException("No connected AWS account found and AWS credentials failed ("
                            + idInfo.errorCategory() + "): " + idInfo.message());
                }
                CloudAccount acc = new CloudAccount();
                acc.setAccountName(idInfo.identityName() != null
                        ? "AWS (" + idInfo.accountId() + " · " + idInfo.identityName() + ")"
                        : "AWS Account (" + idInfo.accountId() + ")");
                acc.setAccountIdentifier(idInfo.accountId());
                acc.setProvider("AWS");
                acc.setRegion((targetRegion != null && !targetRegion.isBlank()) ? targetRegion.trim() : idInfo.region());
                acc.setAwsProfile(idInfo.profileName());
                acc.setCallerArn(idInfo.arn());
                acc.setCallerIdentity(idInfo.identityName());
                acc.setStatus("CONNECTED");
                acc.setOwner(currentUser);
                acc.setLastValidatedAt(LocalDateTime.now());
                cloudAccount = cloudAccountRepository.save(acc);
            }
        }

        if ("DISCONNECTED".equalsIgnoreCase(cloudAccount.getStatus())) {
            throw new RuntimeException("AWS account '" + cloudAccount.getAccountName()
                    + "' (" + cloudAccount.getAccountIdentifier() + ") is DISCONNECTED. Reconnect and verify STS identity before scanning.");
        }

        String activeRegionStr = (targetRegion != null && !targetRegion.isBlank())
                ? targetRegion.trim()
                : (cloudAccount.getRegion() != null && !cloudAccount.getRegion().isBlank()
                    ? cloudAccount.getRegion()
                    : awsClientProvider.getConfiguredRegion().id());
        Region activeRegion = Region.of(activeRegionStr);

        // 1b. Pre-flight STS authentication verification before invoking resource scanners
        AwsIdentityService.ValidationResult stsCheck = awsIdentityService.validateConnection(
                cloudAccount.getAccountIdentifier(),
                cloudAccount.getRoleArn(),
                cloudAccount.getExternalId(),
                activeRegionStr,
                cloudAccount.getAwsProfile()
        );

        if (!stsCheck.valid()) {
            cloudAccount.setStatus("ERROR");
            cloudAccount.setLastError(stsCheck.message());
            cloudAccount.setLastValidatedAt(LocalDateTime.now());
            cloudAccountRepository.save(cloudAccount);

            String authFailureSummary = "Authentication Failed (" + stsCheck.errorCategory() + "): " + stsCheck.message();
            ScanHistory failedHistory = new ScanHistory();
            failedHistory.setCloudAccount(cloudAccount);
            failedHistory.setScanScope(activeRegionStr);
            failedHistory.setResourcesScanned(0);
            failedHistory.setFindingsCount(0);
            failedHistory.setStatus("FAILED");
            failedHistory.setErrorSummary(authFailureSummary);
            failedHistory.setScannedAt(startTime);
            failedHistory.setCompletedAt(LocalDateTime.now());
            scanHistoryRepository.save(failedHistory);

            try {
                auditLogService.logAction(
                        "AWS_SECURITY_SCAN_FAILED",
                        String.format("AWS scan aborted on account %s [%s] due to STS authentication failure (%s): %s",
                                cloudAccount.getAccountIdentifier(), activeRegionStr, stsCheck.errorCategory(), stsCheck.message()),
                        currentUser
                );
            } catch (Exception ignored) {}

            throw new RuntimeException(authFailureSummary);
        }

        List<CloudResource> allScannedResources = new ArrayList<>();
        List<String> partialErrors = new ArrayList<>();
        List<String> permissionErrors = new ArrayList<>();
        List<String> authErrors = new ArrayList<>();

        // 2. Discover S3 Buckets
        try (S3Client s3 = awsClientProvider.createS3Client(cloudAccount, activeRegion)) {
            discoverS3Resources(s3, cloudAccount, allScannedResources, partialErrors, permissionErrors);
        } catch (Exception e) {
            classifyServiceException("S3 Inventory", e, authErrors, permissionErrors, partialErrors);
        }

        // 3. Discover EC2 Instances, Security Groups, and EBS Volumes
        try (Ec2Client ec2 = awsClientProvider.createEc2Client(cloudAccount, activeRegion)) {
            try {
                discoverEc2SecurityGroups(ec2, cloudAccount, activeRegionStr, allScannedResources, partialErrors);
            } catch (Exception e) {
                classifyServiceException("EC2 SecurityGroups", e, authErrors, permissionErrors, partialErrors);
            }
            try {
                discoverEc2Instances(ec2, cloudAccount, activeRegionStr, allScannedResources, partialErrors);
            } catch (Exception e) {
                classifyServiceException("EC2 Instances", e, authErrors, permissionErrors, partialErrors);
            }
            try {
                discoverEbsVolumes(ec2, cloudAccount, activeRegionStr, allScannedResources, partialErrors);
            } catch (Exception e) {
                classifyServiceException("EBS Volumes", e, authErrors, permissionErrors, partialErrors);
            }
        } catch (Exception e) {
            classifyServiceException("EC2 Client", e, authErrors, permissionErrors, partialErrors);
        }

        // 4. Discover IAM Users & MFA posture
        try (IamClient iam = awsClientProvider.createIamClient(cloudAccount)) {
            discoverIamResources(iam, cloudAccount, allScannedResources, partialErrors, permissionErrors);
        } catch (Exception e) {
            classifyServiceException("IAM Inventory", e, authErrors, permissionErrors, partialErrors);
        }

        // 5. Discover CloudTrail
        try (CloudTrailClient ct = awsClientProvider.createCloudTrailClient(cloudAccount, activeRegion)) {
            discoverCloudTrailResources(ct, cloudAccount, activeRegionStr, allScannedResources, partialErrors, permissionErrors);
        } catch (Exception e) {
            classifyServiceException("CloudTrail Inventory", e, authErrors, permissionErrors, partialErrors);
        }

        if (!authErrors.isEmpty() && allScannedResources.isEmpty()) {
            String errMsg = "AWS Authentication Failed: " + String.join(" | ", authErrors);
            cloudAccount.setStatus("ERROR");
            cloudAccount.setLastError(errMsg);
            cloudAccount.setLastValidatedAt(LocalDateTime.now());
            cloudAccountRepository.save(cloudAccount);

            ScanHistory failedHistory = new ScanHistory();
            failedHistory.setCloudAccount(cloudAccount);
            failedHistory.setScanScope(activeRegionStr);
            failedHistory.setResourcesScanned(0);
            failedHistory.setFindingsCount(0);
            failedHistory.setStatus("FAILED");
            failedHistory.setErrorSummary(errMsg);
            failedHistory.setScannedAt(startTime);
            failedHistory.setCompletedAt(LocalDateTime.now());
            scanHistoryRepository.save(failedHistory);

            throw new RuntimeException(errMsg);
        }

        // 6. Security Rule Evaluation
        List<Finding> generatedFindings = new ArrayList<>();

        for (CloudResource resource : allScannedResources) {
            for (SecurityRuleEvaluator evaluator : evaluators) {
                RuleEvaluationResult evalResult = evaluator.evaluateRule(resource);

                if (evalResult.isNotEvaluated()) {
                    partialErrors.add(String.format("[%s on %s] %s", evalResult.getRuleId(), resource.getResourceId(), evalResult.getStatusNote()));
                    continue;
                }

                String ruleId = evalResult.getRuleId();
                Optional<Finding> existingOpt = findingRepository.findByCloudResourceAndRuleId(resource, ruleId);

                if (evalResult.isViolated()) {
                    if (existingOpt.isPresent()) {
                        Finding existing = existingOpt.get();
                        existing.setLastSeen(LocalDateTime.now());
                        existing.setEvidence(evalResult.getEvidence());
                        existing.setRemediation(evalResult.getRemediation());
                        existing.setSeverity(evalResult.getSeverity());

                        // Reopen resolved finding if detected again
                        if ("RESOLVED".equalsIgnoreCase(existing.getStatus())) {
                            existing.setStatus("OPEN");
                            log.info("Reopening resolved finding {} because issue was detected again in live scan", existing.getId());
                        }

                        Finding saved = findingRepository.save(existing);
                        generatedFindings.add(saved);
                    } else {
                        Finding newFinding = new Finding();
                        newFinding.setCloudResource(resource);
                        newFinding.setRuleId(ruleId);
                        newFinding.setTitle(evalResult.getTitle());
                        newFinding.setDescription(evalResult.getDescription());
                        newFinding.setSeverity(evalResult.getSeverity());
                        newFinding.setStatus("OPEN");
                        newFinding.setEvidence(evalResult.getEvidence());
                        newFinding.setRemediation(evalResult.getRemediation());
                        newFinding.setFirstSeen(LocalDateTime.now());
                        newFinding.setLastSeen(LocalDateTime.now());
                        Finding saved = findingRepository.save(newFinding);
                        generatedFindings.add(saved);
                    }
                } else if (evalResult.isPassed()) {
                    // Mark previously OPEN finding as RESOLVED because rule passed
                    if (existingOpt.isPresent()) {
                        Finding existing = existingOpt.get();
                        if ("OPEN".equalsIgnoreCase(existing.getStatus()) || "IN_PROGRESS".equalsIgnoreCase(existing.getStatus())) {
                            existing.setStatus("RESOLVED");
                            existing.setLastSeen(LocalDateTime.now());
                            findingRepository.save(existing);
                            log.info("Marked finding {} as RESOLVED because resource {} passed evaluation", existing.getId(), resource.getResourceId());
                        }
                    }
                }
            }
        }

        // 7. Update CloudAccount status
        String scanStatus = partialErrors.isEmpty() ? "COMPLETED" : "PARTIAL_FAILURE";
        cloudAccount.setStatus("CONNECTED");
        cloudAccount.setLastError(null);
        cloudAccount.setCallerArn(stsCheck.arn());
        cloudAccount.setCallerIdentity(stsCheck.identityName());
        cloudAccount.setAwsProfile(stsCheck.profileName());
        cloudAccount.setLastValidatedAt(LocalDateTime.now());
        cloudAccountRepository.save(cloudAccount);

        // 8. Persist ScanHistory record
        String errorSummary = partialErrors.isEmpty() ? null : String.join(" | ", partialErrors);

        ScanHistory history = new ScanHistory();
        history.setCloudAccount(cloudAccount);
        history.setCloudResource(!allScannedResources.isEmpty() ? allScannedResources.get(0) : null);
        history.setScanScope(activeRegionStr);
        history.setResourcesScanned(allScannedResources.size());
        history.setFindingsCount(generatedFindings.size());
        history.setStatus(scanStatus);
        history.setErrorSummary(errorSummary);
        history.setScannedAt(startTime);
        history.setCompletedAt(LocalDateTime.now());

        Map<String, Object> coverage = new HashMap<>();
        coverage.put("targetRegion", activeRegionStr);
        coverage.put("profileUsed", stsCheck.profileName());
        coverage.put("resourcesDiscovered", allScannedResources.size());
        coverage.put("rulesEvaluated", evaluators.size());
        coverage.put("findingsDetected", generatedFindings.size());
        coverage.put("durationMs", java.time.Duration.between(startTime, LocalDateTime.now()).toMillis());
        coverage.put("permissionDenials", permissionErrors.size());
        coverage.put("partialErrorsCount", partialErrors.size());
        coverage.put("servicesScanned", List.of("S3", "EC2", "SECURITY_GROUP", "EBS_VOLUME", "IAM_USER", "CLOUDTRAIL"));
        try {
            history.setCoverageDetails(objectMapper.writeValueAsString(coverage));
        } catch (Exception ignored) {}

        ScanHistory savedHistory = scanHistoryRepository.save(history);

        // 9. Persist AuditLog event
        try {
            auditLogService.logAction(
                    "AWS_SECURITY_SCAN",
                    String.format("Executed AWS security scan on account %s [%s]. Resources evaluated: %d, Findings detected: %d. Status: %s",
                            cloudAccount.getAccountIdentifier(), activeRegionStr, allScannedResources.size(), generatedFindings.size(), scanStatus),
                    currentUser
            );
        } catch (Exception e) {
            log.warn("Failed to write audit log for scan: {}", e.getMessage());
        }

        return new FullScanResult(
                savedHistory.getId(),
                cloudAccount.getAccountIdentifier(),
                scanStatus,
                allScannedResources.size(),
                generatedFindings.size(),
                errorSummary,
                generatedFindings
        );
    }

    private void classifyServiceException(
            String serviceName,
            Exception e,
            List<String> authErrors,
            List<String> permissionErrors,
            List<String> partialErrors) {

        if (e instanceof AwsServiceException awsEx) {
            String code = awsEx.awsErrorDetails() != null && awsEx.awsErrorDetails().errorCode() != null
                    ? awsEx.awsErrorDetails().errorCode()
                    : "";
            String msg = awsEx.awsErrorDetails() != null && awsEx.awsErrorDetails().errorMessage() != null
                    ? awsEx.awsErrorDetails().errorMessage()
                    : awsEx.getMessage();
            String lowerCode = code.toLowerCase();

            if (lowerCode.contains("invalidclienttokenid") || lowerCode.contains("expired")
                    || lowerCode.contains("signaturedoesnotmatch") || lowerCode.contains("unrecognizedclient")) {
                String authMsg = "[" + serviceName + "] Authentication error (" + code + "): " + msg;
                log.warn("{}", authMsg);
                authErrors.add(authMsg);
                return;
            }

            if (awsEx.statusCode() == 403 || lowerCode.contains("accessdenied") || lowerCode.contains("unauthorized")) {
                String permMsg = "[" + serviceName + " Permission Denied] Missing IAM read permission (" + code + "): " + msg;
                log.warn("{}", permMsg);
                permissionErrors.add(permMsg);
                partialErrors.add(permMsg);
                return;
            }
        } else if (e instanceof SdkClientException) {
            String msg = e.getMessage() != null ? e.getMessage() : "SDK client error";
            if (msg.toLowerCase().contains("credentials") || msg.toLowerCase().contains("profile")) {
                log.warn("[{}] Credential error: {}", serviceName, msg);
                authErrors.add("[" + serviceName + "] " + msg);
                return;
            }
        }

        log.warn("{} discovery failed: {}", serviceName, e.getMessage());
        partialErrors.add("[" + serviceName + "] " + e.getMessage());
    }

    private void discoverS3Resources(S3Client s3, CloudAccount account, List<CloudResource> outResources, List<String> errors, List<String> permissionErrors) {
        ListBucketsResponse bucketsRes = s3.listBuckets();
        for (Bucket b : bucketsRes.buckets()) {
            String bucketName = b.name();
            Map<String, Object> config = new HashMap<>();
            config.put("bucketName", bucketName);
            config.put("arn", "arn:aws:s3:::" + bucketName);
            config.put("creationDate", b.creationDate() != null ? b.creationDate().toString() : null);

            boolean permissionDenied = false;

            // Get Public Access Block
            try {
                GetPublicAccessBlockResponse pab = s3.getPublicAccessBlock(
                        GetPublicAccessBlockRequest.builder().bucket(bucketName).build()
                );
                PublicAccessBlockConfiguration pcfg = pab.publicAccessBlockConfiguration();
                Map<String, Object> pabMap = new HashMap<>();
                pabMap.put("blockPublicAcls", pcfg.blockPublicAcls());
                pabMap.put("ignorePublicAcls", pcfg.ignorePublicAcls());
                pabMap.put("blockPublicPolicy", pcfg.blockPublicPolicy());
                pabMap.put("restrictPublicBuckets", pcfg.restrictPublicBuckets());
                config.put("publicAccessBlock", pabMap);
            } catch (S3Exception e) {
                String code = e.awsErrorDetails() != null ? e.awsErrorDetails().errorCode() : "";
                if ("NoSuchPublicAccessBlockConfiguration".equals(code) || e.statusCode() == 404) {
                    Map<String, Object> pabMap = new HashMap<>();
                    pabMap.put("blockPublicAcls", false);
                    pabMap.put("ignorePublicAcls", false);
                    pabMap.put("blockPublicPolicy", false);
                    pabMap.put("restrictPublicBuckets", false);
                    config.put("publicAccessBlock", pabMap);
                } else if (e.statusCode() == 403) {
                    permissionDenied = true;
                    String permMsg = String.format("[S3 PAB: %s] AccessDenied reading public access block", bucketName);
                    errors.add(permMsg);
                    permissionErrors.add(permMsg);
                }
            } catch (Exception e) {
                config.put("publicAccessBlock", Map.of("blockPublicAcls", false, "ignorePublicAcls", false, "blockPublicPolicy", false, "restrictPublicBuckets", false));
            }

            // Inspect Bucket Policy
            try {
                GetBucketPolicyResponse polRes = s3.getBucketPolicy(GetBucketPolicyRequest.builder().bucket(bucketName).build());
                String polStr = polRes.policy();
                config.put("hasPolicy", true);
                boolean isPublic = polStr != null && (polStr.contains("\"Principal\":\"*\"") || polStr.contains("\"Principal\": \"*\""));
                config.put("policyIsPublic", isPublic);
            } catch (S3Exception e) {
                config.put("hasPolicy", false);
                config.put("policyIsPublic", false);
            } catch (Exception e) {
                config.put("hasPolicy", false);
                config.put("policyIsPublic", false);
            }

            // Inspect Bucket ACL
            try {
                GetBucketAclResponse acl = s3.getBucketAcl(GetBucketAclRequest.builder().bucket(bucketName).build());
                boolean publicAcl = acl.grants().stream().anyMatch(g ->
                        g.grantee() != null && g.grantee().uri() != null
                                && g.grantee().uri().contains("AllUsers"));
                config.put("aclIsPublic", publicAcl);
            } catch (Exception e) {
                config.put("aclIsPublic", false);
            }

            // Inspect Server-Side Encryption
            try {
                GetBucketEncryptionResponse enc = s3.getBucketEncryption(GetBucketEncryptionRequest.builder().bucket(bucketName).build());
                config.put("encryptionEnabled", enc.serverSideEncryptionConfiguration() != null && !enc.serverSideEncryptionConfiguration().rules().isEmpty());
            } catch (Exception e) {
                config.put("encryptionEnabled", false);
            }

            // Inspect Bucket Versioning
            try {
                GetBucketVersioningResponse ver = s3.getBucketVersioning(GetBucketVersioningRequest.builder().bucket(bucketName).build());
                boolean isEnabled = ver.status() != null && "Enabled".equalsIgnoreCase(ver.statusAsString());
                config.put("versioningEnabled", isEnabled);
                config.put("versioningStatus", ver.statusAsString() != null ? ver.statusAsString() : "Disabled");
            } catch (Exception e) {
                config.put("versioningEnabled", false);
                config.put("versioningStatus", "Disabled");
            }

            config.put("permissionDenied", permissionDenied);

            try {
                String jsonConfig = objectMapper.writeValueAsString(config);
                CloudResource saved = upsertResource(
                        bucketName,
                        "S3",
                        bucketName,
                        "global",
                        permissionDenied ? "PARTIAL_PERMISSION" : "ACTIVE",
                        jsonConfig,
                        account
                );
                outResources.add(saved);
            } catch (Exception e) {
                log.warn("Error saving S3 resource: {}", e.getMessage());
            }
        }
    }

    private void discoverEc2SecurityGroups(Ec2Client ec2, CloudAccount account, String region, List<CloudResource> outResources, List<String> errors) {
        DescribeSecurityGroupsRequest req = DescribeSecurityGroupsRequest.builder().build();
        for (DescribeSecurityGroupsResponse page : ec2.describeSecurityGroupsPaginator(req)) {
            for (SecurityGroup sg : page.securityGroups()) {
                Map<String, Object> config = new HashMap<>();
                config.put("groupId", sg.groupId());
                config.put("groupName", sg.groupName());
                config.put("description", sg.description());
                config.put("vpcId", sg.vpcId());

                List<Map<String, Object>> rulesList = new ArrayList<>();
                for (IpPermission p : sg.ipPermissions()) {
                    Map<String, Object> r = new HashMap<>();
                    r.put("protocol", p.ipProtocol());
                    r.put("fromPort", p.fromPort());
                    r.put("toPort", p.toPort());

                    boolean isPublicIpv4 = p.ipRanges().stream().anyMatch(range -> "0.0.0.0/0".equals(range.cidrIp()));
                    boolean isPublicIpv6 = p.ipv6Ranges().stream().anyMatch(range -> "::/0".equals(range.cidrIpv6()));
                    r.put("publicIpv4", isPublicIpv4 || isPublicIpv6);
                    rulesList.add(r);
                }
                config.put("inboundRules", rulesList);

                try {
                    String jsonConfig = objectMapper.writeValueAsString(config);
                    CloudResource saved = upsertResource(
                            sg.groupId(),
                            "SECURITY_GROUP",
                            sg.groupName() != null ? sg.groupName() : sg.groupId(),
                            region,
                            "ACTIVE",
                            jsonConfig,
                            account
                    );
                    outResources.add(saved);
                } catch (Exception e) {
                    log.warn("Error saving security group: {}", e.getMessage());
                }
            }
        }
    }

    private void discoverEc2Instances(Ec2Client ec2, CloudAccount account, String region, List<CloudResource> outResources, List<String> errors) {
        DescribeInstancesRequest req = DescribeInstancesRequest.builder().build();
        for (DescribeInstancesResponse page : ec2.describeInstancesPaginator(req)) {
            for (Reservation res : page.reservations()) {
                for (Instance inst : res.instances()) {
                    String name = inst.tags().stream()
                            .filter(t -> "Name".equalsIgnoreCase(t.key()))
                            .map(Tag::value)
                            .findFirst()
                            .orElse(inst.instanceId());

                    Map<String, Object> config = new HashMap<>();
                    config.put("instanceId", inst.instanceId());
                    config.put("instanceType", inst.instanceTypeAsString());
                    config.put("state", inst.state().nameAsString());
                    config.put("publicIp", inst.publicIpAddress());
                    config.put("privateIp", inst.privateIpAddress());
                    config.put("hasPublicIp", inst.publicIpAddress() != null && !inst.publicIpAddress().isBlank());
                    config.put("subnetId", inst.subnetId());
                    config.put("vpcId", inst.vpcId());

                    if (inst.metadataOptions() != null) {
                        config.put("httpTokens", inst.metadataOptions().httpTokensAsString());
                    }

                    try {
                        String jsonConfig = objectMapper.writeValueAsString(config);
                        CloudResource saved = upsertResource(
                                inst.instanceId(),
                                "EC2",
                                name,
                                region,
                                inst.state().nameAsString().toUpperCase(),
                                jsonConfig,
                                account
                        );
                        outResources.add(saved);
                    } catch (Exception e) {
                        log.warn("Error saving EC2 instance: {}", e.getMessage());
                    }
                }
            }
        }
    }

    private void discoverEbsVolumes(Ec2Client ec2, CloudAccount account, String region, List<CloudResource> outResources, List<String> errors) {
        DescribeVolumesRequest req = DescribeVolumesRequest.builder().build();
        for (DescribeVolumesResponse page : ec2.describeVolumesPaginator(req)) {
            for (Volume vol : page.volumes()) {
                Map<String, Object> config = new HashMap<>();
                config.put("volumeId", vol.volumeId());
                config.put("sizeGb", vol.size());
                config.put("volumeType", vol.volumeTypeAsString());
                config.put("encrypted", vol.encrypted() != null && vol.encrypted());
                config.put("snapshotId", vol.snapshotId());
                config.put("state", vol.stateAsString());
                config.put("backupProtected", vol.snapshotId() != null && !vol.snapshotId().isBlank());

                try {
                    String jsonConfig = objectMapper.writeValueAsString(config);
                    CloudResource saved = upsertResource(
                            vol.volumeId(),
                            "EBS_VOLUME",
                            vol.volumeId(),
                            region,
                            vol.stateAsString().toUpperCase(),
                            jsonConfig,
                            account
                    );
                    outResources.add(saved);
                } catch (Exception e) {
                    log.warn("Error saving EBS volume: {}", e.getMessage());
                }
            }
        }
    }

    private void discoverIamResources(IamClient iam, CloudAccount account, List<CloudResource> outResources, List<String> errors, List<String> permissionErrors) {
        for (User u : iam.listUsersPaginator().users()) {
            Map<String, Object> config = new HashMap<>();
            config.put("userName", u.userName());
            config.put("arn", u.arn());
            config.put("userId", u.userId());

            int mfaCount = 0;
            try {
                ListMfaDevicesResponse mfaRes = iam.listMFADevices(ListMfaDevicesRequest.builder().userName(u.userName()).build());
                mfaCount = mfaRes.mfaDevices().size();
            } catch (Exception e) {
                log.warn("Failed to check MFA for user {}: {}", u.userName(), e.getMessage());
                String permMsg = String.format("[IAM User %s] %s", u.userName(), e.getMessage());
                errors.add(permMsg);
                if (e instanceof AwsServiceException awsEx && (awsEx.statusCode() == 403 || String.valueOf(e.getMessage()).contains("AccessDenied"))) {
                    permissionErrors.add(permMsg);
                }
            }

            config.put("mfaDevicesCount", mfaCount);
            config.put("mfaActive", mfaCount > 0);

            try {
                String jsonConfig = objectMapper.writeValueAsString(config);
                CloudResource saved = upsertResource(
                        u.userName(),
                        "IAM_USER",
                        u.userName(),
                        "global",
                        mfaCount > 0 ? "COMPLIANT" : "NON_COMPLIANT",
                        jsonConfig,
                        account
                );
                outResources.add(saved);
            } catch (Exception e) {
                log.warn("Error saving IAM user: {}", e.getMessage());
            }
        }
    }

    private void discoverCloudTrailResources(CloudTrailClient ct, CloudAccount account, String region, List<CloudResource> outResources, List<String> errors, List<String> permissionErrors) {
        DescribeTrailsResponse trailsRes = ct.describeTrails();
        List<Trail> trails = trailsRes.trailList();

        if (trails == null || trails.isEmpty()) {
            // Missing CloudTrail in account: create synthetic account-level resource
            Map<String, Object> config = new HashMap<>();
            config.put("accountId", account.getAccountIdentifier());
            config.put("trailsCount", 0);
            config.put("isLogging", false);

            try {
                String jsonConfig = objectMapper.writeValueAsString(config);
                CloudResource saved = upsertResource(
                        "cloudtrail-account-" + account.getAccountIdentifier(),
                        "CLOUDTRAIL_CONFIG",
                        "CloudTrail (Account " + account.getAccountIdentifier() + ")",
                        region,
                        "MISSING",
                        jsonConfig,
                        account
                );
                outResources.add(saved);
            } catch (Exception e) {
                log.warn("Error saving missing CloudTrail config: {}", e.getMessage());
            }
            return;
        }

        for (Trail t : trails) {
            String trailName = t.name();
            Map<String, Object> config = new HashMap<>();
            config.put("trailName", trailName);
            config.put("arn", t.trailARN());
            config.put("isMultiRegionTrail", t.isMultiRegionTrail() != null && t.isMultiRegionTrail());
            config.put("s3BucketName", t.s3BucketName());

            boolean isLogging = false;
            try {
                GetTrailStatusResponse st = ct.getTrailStatus(GetTrailStatusRequest.builder().name(trailName).build());
                isLogging = st.isLogging() != null && st.isLogging();
            } catch (Exception e) {
                log.warn("Failed to check status for trail {}: {}", trailName, e.getMessage());
                String permMsg = String.format("[CloudTrail Status %s] %s", trailName, e.getMessage());
                errors.add(permMsg);
                if (e instanceof AwsServiceException awsEx && (awsEx.statusCode() == 403 || String.valueOf(e.getMessage()).contains("AccessDenied"))) {
                    permissionErrors.add(permMsg);
                }
            }

            config.put("isLogging", isLogging);

            try {
                String jsonConfig = objectMapper.writeValueAsString(config);
                CloudResource saved = upsertResource(
                        trailName,
                        "CLOUDTRAIL",
                        trailName,
                        t.homeRegion() != null ? t.homeRegion() : region,
                        isLogging ? "ACTIVE" : "STOPPED",
                        jsonConfig,
                        account
                );
                outResources.add(saved);
            } catch (Exception e) {
                log.warn("Error saving CloudTrail resource: {}", e.getMessage());
            }
        }
    }

    private CloudResource upsertResource(
            String resourceId,
            String resourceType,
            String name,
            String region,
            String status,
            String config,
            CloudAccount account) {
        Optional<CloudResource> existing = cloudResourceRepository.findByResourceIdAndCloudAccount(resourceId, account);
        CloudResource resource = existing.orElseGet(CloudResource::new);
        resource.setResourceId(resourceId);
        resource.setResourceType(resourceType);
        resource.setResourceName(name != null ? name : resourceId);
        resource.setRegion(region != null ? region : "us-east-1");
        resource.setStatus(status != null ? status : "ACTIVE");
        resource.setConfiguration(config);
        resource.setCloudAccount(account);
        return cloudResourceRepository.save(resource);
    }
}
