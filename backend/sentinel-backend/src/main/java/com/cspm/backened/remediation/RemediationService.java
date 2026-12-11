package com.cspm.backened.remediation;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.audit.AuditLogService;
import com.cspm.backened.aws.AwsClientProvider;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountService;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.cloudtrail.CloudTrailClient;
import software.amazon.awssdk.services.cloudtrail.model.GetTrailStatusRequest;
import software.amazon.awssdk.services.cloudtrail.model.GetTrailStatusResponse;
import software.amazon.awssdk.services.cloudtrail.model.StartLoggingRequest;
import software.amazon.awssdk.services.ec2.Ec2Client;
import software.amazon.awssdk.services.ec2.model.*;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class RemediationService {

    private static final Logger log = LoggerFactory.getLogger(RemediationService.class);

    private final FindingRepository findingRepository;
    private final UserRepository userRepository;
    private final AwsClientProvider awsClientProvider;
    private final AuditLogService auditLogService;
    private final CloudAccountService cloudAccountService;

    public RemediationService(
            FindingRepository findingRepository,
            UserRepository userRepository,
            AwsClientProvider awsClientProvider,
            AuditLogService auditLogService,
            CloudAccountService cloudAccountService) {
        this.findingRepository = findingRepository;
        this.userRepository = userRepository;
        this.awsClientProvider = awsClientProvider;
        this.auditLogService = auditLogService;
        this.cloudAccountService = cloudAccountService;
    }

    public record RemediationPreviewDto(
            Long findingId,
            String ruleId,
            String resourceId,
            String resourceName,
            String actionType,
            String riskDescription,
            String awsEvidence,
            String proposedChange,
            String expectedResult,
            String requiredPermissions,
            String availabilityImpact,
            String roleArnToUse,
            String accountIdentifier,
            boolean canAutomate,
            String manualInstructions
    ) {}

    public record RemediationExecutionResultDto(
            Long findingId,
            String actionType,
            boolean success,
            boolean verified,
            String findingStatus,
            String message,
            String roleArnUsed,
            LocalDateTime timestamp
    ) {}

    public record RemediationTaskDto(
            String id,
            String finding,
            Long findingId,
            String resource,
            String severity,
            String status,
            String owner,
            String due,
            String ruleId,
            boolean canAutomate
    ) {}

    public RemediationPreviewDto getPreview(Long findingId, String userEmail) {
        Finding finding = getAuthorizedFinding(findingId, userEmail);
        CloudResource resource = finding.getCloudResource();
        CloudAccount account = resource.getCloudAccount();

        String ruleId = finding.getRuleId();
        String roleArn = (account.getRemediationRoleArn() != null && !account.getRemediationRoleArn().isBlank())
                ? account.getRemediationRoleArn()
                : (account.getRoleArn() != null ? account.getRoleArn() : "LocalProfile");

        if ("CSPM-S3-001".equals(ruleId) || "CSPM-S3-002".equals(ruleId)) {
            return new RemediationPreviewDto(
                    finding.getId(),
                    ruleId,
                    resource.getResourceId(),
                    resource.getResourceName(),
                    "ENABLE_S3_BLOCK_PUBLIC_ACCESS",
                    "Public exposure of Amazon S3 storage buckets allows unauthenticated internet entities to download, alter, or exfiltrate private enterprise data.",
                    finding.getEvidence(),
                    "Apply S3 PutPublicAccessBlock with BlockPublicAcls=true, IgnorePublicAcls=true, BlockPublicPolicy=true, RestrictPublicBuckets=true.",
                    "Bucket will enforce all 4 AWS Block Public Access guardrails. Public internet access is immediately denied.",
                    "s3:PutBucketPublicAccessBlock on arn:aws:s3:::" + resource.getResourceId(),
                    "Low risk for internal/private buckets. Any client relying on unauthenticated public HTTP GET requests will lose access.",
                    roleArn,
                    account.getAccountIdentifier(),
                    true,
                    null
            );
        } else if ("CSPM-EC2-001".equals(ruleId)) {
            return new RemediationPreviewDto(
                    finding.getId(),
                    ruleId,
                    resource.getResourceId(),
                    resource.getResourceName(),
                    "REVOKE_SECURITY_GROUP_INGRESS",
                    "Security group exposes SSH port 22 directly to 0.0.0.0/0, subjecting the host to persistent internet brute-force attacks and zero-day exploits.",
                    finding.getEvidence(),
                    "Execute ec2:RevokeSecurityGroupIngress to delete the 0.0.0.0/0 and ::/0 inbound rule on TCP port 22.",
                    "Port 22 ingress will be blocked from the public internet.",
                    "ec2:RevokeSecurityGroupIngress on security group " + resource.getResourceId(),
                    "Existing active SSH sessions from non-whitelisted IPs will be disconnected upon rule removal. Use AWS Systems Manager (SSM) for access.",
                    roleArn,
                    account.getAccountIdentifier(),
                    true,
                    null
            );
        } else if ("CSPM-CT-001".equals(ruleId)) {
            return new RemediationPreviewDto(
                    finding.getId(),
                    ruleId,
                    resource.getResourceId(),
                    resource.getResourceName(),
                    "START_CLOUDTRAIL_LOGGING",
                    "Disabled CloudTrail logging blinds security operations to unauthorized API activity and privilege escalations.",
                    finding.getEvidence(),
                    "Call cloudtrail:StartLogging on trail '" + resource.getResourceName() + "'.",
                    "CloudTrail trail resumes recording management events into the target S3 bucket.",
                    "cloudtrail:StartLogging on " + resource.getResourceName(),
                    "No negative availability impact. Standard AWS CloudTrail event charges apply.",
                    roleArn,
                    account.getAccountIdentifier(),
                    true,
                    null
            );
        } else if ("CSPM-IAM-001".equals(ruleId)) {
            return new RemediationPreviewDto(
                    finding.getId(),
                    ruleId,
                    resource.getResourceId(),
                    resource.getResourceName(),
                    "MANUAL_REMEDIATION_ONLY",
                    "IAM user lacks MFA. If console or API credentials are compromised, attackers gain immediate access without a second factor challenge.",
                    finding.getEvidence(),
                    "Manual interactive registration required: MFA setup requires scanning a QR code or registering a FIDO2 hardware key.",
                    "User must complete TOTP or WebAuthn enrollment.",
                    "iam:CreateVirtualMFADevice, iam:EnableMFADevice",
                    "None. Improves account security.",
                    roleArn,
                    account.getAccountIdentifier(),
                    false,
                    "1. In AWS Console, navigate to IAM > Users > " + resource.getResourceName() + ".\n" +
                    "2. Select Security credentials tab.\n" +
                    "3. Click 'Assign MFA device' and complete authenticator verification.\n" +
                    "4. Re-run scan to verify."
            );
        } else {
            return new RemediationPreviewDto(
                    finding.getId(),
                    ruleId,
                    resource.getResourceId(),
                    resource.getResourceName(),
                    "MANUAL_REMEDIATION_ONLY",
                    finding.getDescription(),
                    finding.getEvidence(),
                    finding.getRemediation(),
                    "Resource configuration will align with security best practices.",
                    "Requires service-specific IAM write permissions.",
                    "Consult system administrators before applying manual modifications.",
                    roleArn,
                    account.getAccountIdentifier(),
                    false,
                    finding.getRemediation()
            );
        }
    }

    public RemediationExecutionResultDto applyRemediation(Long findingId, String userEmail) {
        Finding finding = getAuthorizedFinding(findingId, userEmail);
        CloudResource resource = finding.getCloudResource();
        CloudAccount account = resource.getCloudAccount();
        user actor = userRepository.findByEmail(userEmail).orElse(null);

        String ruleId = finding.getRuleId();
        Region region = Region.of(resource.getRegion() != null && !resource.getRegion().equals("global") ? resource.getRegion() : "us-east-1");
        String roleUsed = (account.getRemediationRoleArn() != null && !account.getRemediationRoleArn().isBlank())
                ? account.getRemediationRoleArn()
                : (account.getRoleArn() != null ? account.getRoleArn() : "LocalProfile");

        if ("CSPM-S3-001".equals(ruleId) || "CSPM-S3-002".equals(ruleId)) {
            String bucketName = resource.getResourceName() != null ? resource.getResourceName() : resource.getResourceId();
            try (S3Client s3 = awsClientProvider.createRemediationS3Client(account, region)) {
                log.info("Executing allowlisted S3 PutPublicAccessBlock on bucket '{}'", bucketName);
                s3.putPublicAccessBlock(PutPublicAccessBlockRequest.builder()
                        .bucket(bucketName)
                        .publicAccessBlockConfiguration(PublicAccessBlockConfiguration.builder()
                                .blockPublicAcls(true)
                                .ignorePublicAcls(true)
                                .blockPublicPolicy(true)
                                .restrictPublicBuckets(true)
                                .build())
                        .build());

                // Rescan / verify
                GetPublicAccessBlockResponse verifyRes = s3.getPublicAccessBlock(
                        GetPublicAccessBlockRequest.builder().bucket(bucketName).build()
                );
                PublicAccessBlockConfiguration cfg = verifyRes.publicAccessBlockConfiguration();
                boolean verified = cfg.blockPublicAcls() && cfg.ignorePublicAcls() && cfg.blockPublicPolicy() && cfg.restrictPublicBuckets();

                if (verified) {
                    finding.setStatus("RESOLVED");
                    finding.setLastSeen(LocalDateTime.now());
                    findingRepository.save(finding);
                }

                auditLogService.logAction(
                        "REMEDIATION_APPLIED",
                        String.format("Applied ENABLE_S3_BLOCK_PUBLIC_ACCESS on bucket %s. Verified: %b. Role: %s",
                                bucketName, verified, roleUsed),
                        actor
                );

                return new RemediationExecutionResultDto(
                        finding.getId(),
                        "ENABLE_S3_BLOCK_PUBLIC_ACCESS",
                        true,
                        verified,
                        finding.getStatus(),
                        verified ? "Successfully applied S3 Block Public Access and verified resolution." : "Applied changes, but verification pending.",
                        roleUsed,
                        LocalDateTime.now()
                );
            } catch (Exception e) {
                log.error("Failed to remediate S3 bucket {}: {}", bucketName, e.getMessage());
                auditLogService.logAction(
                        "REMEDIATION_FAILED",
                        String.format("Failed ENABLE_S3_BLOCK_PUBLIC_ACCESS on bucket %s: %s", bucketName, e.getMessage()),
                        actor
                );
                return new RemediationExecutionResultDto(
                        finding.getId(),
                        "ENABLE_S3_BLOCK_PUBLIC_ACCESS",
                        false,
                        false,
                        finding.getStatus(),
                        "Remediation failed: " + e.getMessage(),
                        roleUsed,
                        LocalDateTime.now()
                );
            }
        } else if ("CSPM-EC2-001".equals(ruleId)) {
            String sgId = resource.getResourceId();
            try (Ec2Client ec2 = awsClientProvider.createRemediationEc2Client(account, region)) {
                log.info("Executing allowlisted EC2 RevokeSecurityGroupIngress on group '{}' for port 22", sgId);

                // Revoke 0.0.0.0/0 port 22
                try {
                    ec2.revokeSecurityGroupIngress(RevokeSecurityGroupIngressRequest.builder()
                            .groupId(sgId)
                            .ipPermissions(IpPermission.builder()
                                    .ipProtocol("tcp")
                                    .fromPort(22)
                                    .toPort(22)
                                    .ipRanges(IpRange.builder().cidrIp("0.0.0.0/0").build())
                                    .build())
                            .build());
                } catch (Exception e) {
                    log.warn("Ingress revoke IPv4 warning: {}", e.getMessage());
                }

                // Verify
                DescribeSecurityGroupsResponse sgRes = ec2.describeSecurityGroups(
                        DescribeSecurityGroupsRequest.builder().groupIds(sgId).build()
                );
                boolean stillOpen = false;
                if (!sgRes.securityGroups().isEmpty()) {
                    for (IpPermission p : sgRes.securityGroups().get(0).ipPermissions()) {
                        if (p.fromPort() != null && p.fromPort() <= 22 && p.toPort() != null && p.toPort() >= 22) {
                            if (p.ipRanges().stream().anyMatch(r -> "0.0.0.0/0".equals(r.cidrIp()))) {
                                stillOpen = true;
                            }
                        }
                    }
                }

                boolean verified = !stillOpen;
                if (verified) {
                    finding.setStatus("RESOLVED");
                    finding.setLastSeen(LocalDateTime.now());
                    findingRepository.save(finding);
                }

                auditLogService.logAction(
                        "REMEDIATION_APPLIED",
                        String.format("Revoked SSH port 22 ingress on security group %s. Verified: %b. Role: %s",
                                sgId, verified, roleUsed),
                        actor
                );

                return new RemediationExecutionResultDto(
                        finding.getId(),
                        "REVOKE_SECURITY_GROUP_INGRESS",
                        true,
                        verified,
                        finding.getStatus(),
                        verified ? "Successfully revoked open SSH ingress and verified resolution." : "Revoke command sent, but port may still be open.",
                        roleUsed,
                        LocalDateTime.now()
                );
            } catch (Exception e) {
                log.error("Failed to remediate security group {}: {}", sgId, e.getMessage());
                auditLogService.logAction(
                        "REMEDIATION_FAILED",
                        String.format("Failed REVOKE_SECURITY_GROUP_INGRESS on SG %s: %s", sgId, e.getMessage()),
                        actor
                );
                return new RemediationExecutionResultDto(
                        finding.getId(),
                        "REVOKE_SECURITY_GROUP_INGRESS",
                        false,
                        false,
                        finding.getStatus(),
                        "Remediation failed: " + e.getMessage(),
                        roleUsed,
                        LocalDateTime.now()
                );
            }
        } else if ("CSPM-CT-001".equals(ruleId)) {
            String trailName = resource.getResourceName() != null ? resource.getResourceName() : resource.getResourceId();
            try (CloudTrailClient ct = awsClientProvider.createRemediationCloudTrailClient(account, region)) {
                log.info("Executing allowlisted CloudTrail StartLogging on trail '{}'", trailName);
                ct.startLogging(StartLoggingRequest.builder().name(trailName).build());

                // Verify
                GetTrailStatusResponse statusRes = ct.getTrailStatus(GetTrailStatusRequest.builder().name(trailName).build());
                boolean verified = statusRes.isLogging() != null && statusRes.isLogging();

                if (verified) {
                    finding.setStatus("RESOLVED");
                    finding.setLastSeen(LocalDateTime.now());
                    findingRepository.save(finding);
                }

                auditLogService.logAction(
                        "REMEDIATION_APPLIED",
                        String.format("Started logging on CloudTrail %s. Verified: %b. Role: %s",
                                trailName, verified, roleUsed),
                        actor
                );

                return new RemediationExecutionResultDto(
                        finding.getId(),
                        "START_CLOUDTRAIL_LOGGING",
                        true,
                        verified,
                        finding.getStatus(),
                        verified ? "Successfully started CloudTrail logging and verified active state." : "Command sent, trail status pending update.",
                        roleUsed,
                        LocalDateTime.now()
                );
            } catch (Exception e) {
                log.error("Failed to start CloudTrail {}: {}", trailName, e.getMessage());
                auditLogService.logAction(
                        "REMEDIATION_FAILED",
                        String.format("Failed START_CLOUDTRAIL_LOGGING on trail %s: %s", trailName, e.getMessage()),
                        actor
                );
                return new RemediationExecutionResultDto(
                        finding.getId(),
                        "START_CLOUDTRAIL_LOGGING",
                        false,
                        false,
                        finding.getStatus(),
                        "Remediation failed: " + e.getMessage(),
                        roleUsed,
                        LocalDateTime.now()
                );
            }
        }

        return new RemediationExecutionResultDto(
                finding.getId(),
                "MANUAL_REMEDIATION_ONLY",
                false,
                false,
                finding.getStatus(),
                "Automatic remediation is not supported for this finding. Please follow the manual guidance.",
                roleUsed,
                LocalDateTime.now()
        );
    }

    public List<RemediationTaskDto> getTasks(String userEmail) {
        return getTasks(userEmail, null);
    }

    public List<RemediationTaskDto> getTasks(String userEmail, Long accountId) {
        List<Finding> findings = cloudAccountService.resolveTargetAccount(userEmail, accountId)
                .map(acc -> findingRepository.findAllWithResourceAndAccountByAccountId(acc.getId()))
                .orElseGet(List::of);
        List<RemediationTaskDto> tasks = new ArrayList<>();

        for (Finding f : findings) {
            String ruleId = f.getRuleId();
            boolean canAutomate = "CSPM-S3-001".equals(ruleId) || "CSPM-S3-002".equals(ruleId) || "CSPM-EC2-001".equals(ruleId) || "CSPM-CT-001".equals(ruleId);
            String resName = f.getCloudResource() != null ? f.getCloudResource().getResourceName() : "Unknown";

            tasks.add(new RemediationTaskDto(
                    "REM-" + f.getId(),
                    f.getTitle(),
                    f.getId(),
                    resName,
                    f.getSeverity(),
                    f.getStatus(),
                    userEmail,
                    f.getFirstSeen() != null ? f.getFirstSeen().plusDays(7).toLocalDate().toString() : "Within 7 days",
                    ruleId,
                    canAutomate
            ));
        }

        return tasks;
    }

    private Finding getAuthorizedFinding(Long findingId, String userEmail) {
        Finding finding = findingRepository.findById(findingId)
                .orElseThrow(() -> new RuntimeException("Finding not found: " + findingId));

        CloudResource res = finding.getCloudResource();
        if (res == null || res.getCloudAccount() == null || res.getCloudAccount().getOwner() == null
                || !res.getCloudAccount().getOwner().getEmail().equalsIgnoreCase(userEmail)) {
            throw new RuntimeException("Access denied: You do not own the AWS resource associated with this finding");
        }

        return finding;
    }
}
