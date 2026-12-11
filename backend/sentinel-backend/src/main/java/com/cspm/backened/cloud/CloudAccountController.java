package com.cspm.backened.cloud;

import com.cspm.backened.aws.AwsClientProvider;
import com.cspm.backened.aws.AwsIdentityService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/cloud/accounts")
public class CloudAccountController {

    private final CloudAccountService cloudAccountService;
    private final AwsClientProvider awsClientProvider;
    private final AwsIdentityService awsIdentityService;

    public CloudAccountController(CloudAccountService cloudAccountService) {
        this(cloudAccountService, new AwsClientProvider(), new AwsIdentityService());
    }

    @Autowired
    public CloudAccountController(
            CloudAccountService cloudAccountService,
            AwsClientProvider awsClientProvider,
            AwsIdentityService awsIdentityService) {
        this.cloudAccountService = cloudAccountService;
        this.awsClientProvider = awsClientProvider;
        this.awsIdentityService = awsIdentityService;
    }

    @PostMapping
    public ResponseEntity<CloudAccountResponse> createAccount(
            @Valid @RequestBody CreateCloudAccountRequest request,
            Authentication authentication) {

        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        CloudAccount account = cloudAccountService.createAccount(
                authentication.getName(),
                request.getAccountName(),
                request.getProvider(),
                request.getAccountIdentifier(),
                request.getRegion(),
                request.getRoleArn(),
                request.getRemediationRoleArn(),
                request.getExternalId(),
                request.getAwsProfile()
        );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(CloudAccountResponse.fromEntity(account));
    }

    @GetMapping
    public ResponseEntity<List<CloudAccountResponse>> getMyAccounts(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        List<CloudAccountResponse> accounts = cloudAccountService
                .getMyAccounts(authentication.getName())
                .stream()
                .map(CloudAccountResponse::fromEntity)
                .toList();

        return ResponseEntity.ok(accounts);
    }

    @GetMapping("/{id}")
    public ResponseEntity<CloudAccountResponse> getMyAccount(
            @PathVariable Long id,
            Authentication authentication) {

        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        CloudAccount account = cloudAccountService.getMyAccount(id, authentication.getName());
        return ResponseEntity.ok(CloudAccountResponse.fromEntity(account));
    }

    @PostMapping("/{id}/verify")
    public ResponseEntity<CloudAccountResponse> verifyAccount(
            @PathVariable Long id,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) String awsProfile,
            Authentication authentication) {

        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        CloudAccount account = cloudAccountService.verifyAccount(id, authentication.getName(), region, awsProfile);
        return ResponseEntity.ok(CloudAccountResponse.fromEntity(account));
    }

    @PostMapping("/{id}/disconnect")
    public ResponseEntity<CloudAccountResponse> disconnectAccount(
            @PathVariable Long id,
            Authentication authentication) {

        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        CloudAccount account = cloudAccountService.disconnectAccount(id, authentication.getName());
        return ResponseEntity.ok(CloudAccountResponse.fromEntity(account));
    }

    @GetMapping("/guidance")
    public ResponseEntity<Map<String, Object>> getSetupGuidance(Authentication authentication) {
        String generatedExternalId = "sentinel-" + UUID.randomUUID().toString().substring(0, 8);

        String configuredProfile = awsClientProvider.resolveDisplayProfileName(null);
        String configuredRegion = awsClientProvider.getConfiguredRegion().id();
        String callerAccountPlaceholder = "<YOUR_LOCAL_OR_SENTINEL_AWS_ACCOUNT_ID>";

        try {
            AwsIdentityService.IdentityInfo currentId = awsIdentityService.getCallerIdentity();
            if (currentId.connected() && currentId.accountId() != null && !currentId.accountId().isBlank()) {
                callerAccountPlaceholder = currentId.accountId();
            }
        } catch (Exception ignored) {
        }

        String trustPolicy = """
                {
                  "Version": "2012-10-17",
                  "Statement": [
                    {
                      "Effect": "Allow",
                      "Principal": {
                        "AWS": "arn:aws:iam::%s:root"
                      },
                      "Action": "sts:AssumeRole",
                      "Condition": {
                        "StringEquals": {
                          "sts:ExternalId": "%s"
                        }
                      }
                    }
                  ]
                }
                """.formatted(callerAccountPlaceholder, generatedExternalId);

        String scanPolicy = """
                {
                  "Version": "2012-10-17",
                  "Statement": [
                    {
                      "Sid": "SentinelReadOnlyScanPermissions",
                      "Effect": "Allow",
                      "Action": [
                        "ec2:DescribeInstances",
                        "ec2:DescribeSecurityGroups",
                        "ec2:DescribeVolumes",
                        "s3:ListAllMyBuckets",
                        "s3:GetBucketLocation",
                        "s3:GetBucketPublicAccessBlock",
                        "s3:GetBucketPolicy",
                        "s3:GetBucketPolicyStatus",
                        "s3:GetBucketAcl",
                        "s3:GetEncryptionConfiguration",
                        "s3:GetBucketVersioning",
                        "iam:ListUsers",
                        "iam:ListMFADevices",
                        "iam:GetAccountSummary",
                        "cloudtrail:DescribeTrails",
                        "cloudtrail:GetTrailStatus"
                      ],
                      "Resource": "*"
                    }
                  ]
                }
                """;

        String remediationPolicy = """
                {
                  "Version": "2012-10-17",
                  "Statement": [
                    {
                      "Sid": "SentinelRemediationNarrowPermissions",
                      "Effect": "Allow",
                      "Action": [
                        "s3:PutBucketPublicAccessBlock",
                        "ec2:RevokeSecurityGroupIngress",
                        "cloudtrail:StartLogging"
                      ],
                      "Resource": "*"
                    }
                  ]
                }
                """;

        return ResponseEntity.ok(Map.of(
                "externalId", generatedExternalId,
                "configuredProfile", configuredProfile,
                "configuredRegion", configuredRegion,
                "trustPolicyTemplate", trustPolicy,
                "scanPolicyTemplate", scanPolicy,
                "remediationPolicyTemplate", remediationPolicy,
                "documentation", "Authenticate locally via AWS CLI profile ('" + configuredProfile + "') or create a read-only IAM Role with the trust policy and scan policy in your AWS Console."
        ));
    }
}
