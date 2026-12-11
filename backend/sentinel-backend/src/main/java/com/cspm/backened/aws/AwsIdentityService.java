package com.cspm.backened.aws;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.auth.credentials.AwsSessionCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.sts.StsClient;
import software.amazon.awssdk.services.sts.model.AssumeRoleRequest;
import software.amazon.awssdk.services.sts.model.AssumeRoleResponse;
import software.amazon.awssdk.services.sts.model.Credentials;
import software.amazon.awssdk.services.sts.model.GetCallerIdentityResponse;
import software.amazon.awssdk.services.sts.model.StsException;

import java.io.IOException;
import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.time.LocalDateTime;

@Service
public class AwsIdentityService {

    private static final Logger log = LoggerFactory.getLogger(AwsIdentityService.class);

    private final AwsClientProvider awsClientProvider;

    public AwsIdentityService() {
        this.awsClientProvider = new AwsClientProvider();
    }

    @Autowired
    public AwsIdentityService(AwsClientProvider awsClientProvider) {
        this.awsClientProvider = awsClientProvider;
    }

    public record IdentityInfo(
            String accountId,
            String arn,
            String userId,
            String identityName,
            String identityType,
            String profileName,
            String region,
            boolean connected,
            String status,
            String errorCategory,
            String message,
            LocalDateTime verifiedAt
    ) {}

    public record ValidationResult(
            boolean valid,
            String status,
            String errorCategory,
            String accountId,
            String arn,
            String userId,
            String identityName,
            String identityType,
            String profileName,
            String region,
            String message,
            LocalDateTime verifiedAt
    ) {}

    public record ClassifiedError(String errorCategory, String message) {}

    record ParsedArnIdentity(String identityType, String identityName) {}

    public IdentityInfo getCallerIdentity() {
        return getCallerIdentity(null, null);
    }

    public IdentityInfo getCallerIdentity(String profileName, String regionName) {
        ValidationResult res = validateConnection(null, null, null, regionName, profileName);
        return new IdentityInfo(
                res.accountId(),
                res.arn(),
                res.userId(),
                res.identityName(),
                res.identityType(),
                res.profileName(),
                res.region(),
                res.valid(),
                res.status(),
                res.errorCategory(),
                res.message(),
                res.verifiedAt()
        );
    }

    public ValidationResult validateConnection(
            String expectedAccountId,
            String roleArn,
            String externalId,
            String regionName) {
        return validateConnection(expectedAccountId, roleArn, externalId, regionName, null);
    }

    /**
     * Validates connection to an AWS account using either STS AssumeRole (cross-account)
     * or direct STS GetCallerIdentity (named AWS CLI profile / DefaultCredentialsProvider chain).
     */
    public ValidationResult validateConnection(
            String expectedAccountId,
            String roleArn,
            String externalId,
            String regionName,
            String profileName) {

        Region region = resolveRegion(regionName);
        String displayProfile = awsClientProvider.resolveDisplayProfileName(profileName);

        try (StsClient stsClient = awsClientProvider.createStsClient(profileName, region)) {
            return validateWithStsClient(stsClient, expectedAccountId, roleArn, externalId, region, displayProfile);
        } catch (Exception e) {
            ClassifiedError classified = classifyAwsException(e, displayProfile);
            log.warn("AWS STS verification failed [profile={}, region={}, category={}]: {}",
                    displayProfile, region.id(), classified.errorCategory(), classified.message());
            return new ValidationResult(
                    false,
                    "ERROR",
                    classified.errorCategory(),
                    expectedAccountId,
                    roleArn,
                    null,
                    null,
                    null,
                    displayProfile,
                    region.id(),
                    classified.message(),
                    LocalDateTime.now()
            );
        }
    }

    ValidationResult validateWithStsClient(
            StsClient stsClient,
            String expectedAccountId,
            String roleArn,
            String externalId,
            Region region,
            String displayProfile) {

        LocalDateTime verifiedAt = LocalDateTime.now();

        // Mode 1: Cross-Account STS AssumeRole
        if (roleArn != null && !roleArn.isBlank()) {
            try {
                AssumeRoleRequest.Builder reqBuilder = AssumeRoleRequest.builder()
                        .roleArn(roleArn.trim())
                        .roleSessionName("sentinel-connect-verify")
                        .durationSeconds(900);

                if (externalId != null && !externalId.isBlank()) {
                    reqBuilder.externalId(externalId.trim());
                }

                AssumeRoleResponse response = stsClient.assumeRole(reqBuilder.build());
                String assumedArn = response.assumedRoleUser() != null ? response.assumedRoleUser().arn() : null;
                String assumedUserId = response.assumedRoleUser() != null ? response.assumedRoleUser().assumedRoleId() : null;

                String assumedAccount = extractAccountIdFromArn(assumedArn);
                if (assumedAccount.isBlank() && response.credentials() != null) {
                    Credentials creds = response.credentials();
                    try (StsClient assumedSts = StsClient.builder()
                            .region(region)
                            .credentialsProvider(StaticCredentialsProvider.create(
                                    AwsSessionCredentials.create(
                                            creds.accessKeyId(),
                                            creds.secretAccessKey(),
                                            creds.sessionToken()
                                    )))
                            .build()) {
                        GetCallerIdentityResponse idResp = assumedSts.getCallerIdentity();
                        assumedAccount = idResp.account();
                        assumedArn = idResp.arn();
                        assumedUserId = idResp.userId();
                    }
                }

                ParsedArnIdentity parsed = parseIdentityFromArn(assumedArn);

                if (expectedAccountId != null && !expectedAccountId.isBlank()
                        && !expectedAccountId.trim().equals(assumedAccount)) {
                    return new ValidationResult(
                            false,
                            "ERROR",
                            "ACCOUNT_MISMATCH",
                            assumedAccount,
                            assumedArn,
                            assumedUserId,
                            parsed.identityName(),
                            parsed.identityType(),
                            displayProfile,
                            region.id(),
                            String.format("Assumed role belongs to AWS account %s, but expected %s.", assumedAccount, expectedAccountId.trim()),
                            verifiedAt
                    );
                }

                return new ValidationResult(
                        true,
                        "CONNECTED",
                        null,
                        !assumedAccount.isBlank() ? assumedAccount : expectedAccountId,
                        assumedArn,
                        assumedUserId,
                        parsed.identityName(),
                        parsed.identityType(),
                        displayProfile,
                        region.id(),
                        "STS AssumeRole verification succeeded. Temporary session credentials acquired.",
                        verifiedAt
                );
            } catch (Exception e) {
                ClassifiedError classified = classifyAwsException(e, displayProfile);
                log.warn("STS AssumeRole failed for role '{}' [category={}]: {}",
                        roleArn, classified.errorCategory(), classified.message());
                return new ValidationResult(
                        false,
                        "ERROR",
                        classified.errorCategory(),
                        expectedAccountId,
                        roleArn,
                        null,
                        null,
                        null,
                        displayProfile,
                        region.id(),
                        classified.message(),
                        verifiedAt
                );
            }
        }

        // Mode 2: Direct AWS STS GetCallerIdentity using named profile or default credential chain
        try {
            GetCallerIdentityResponse response = stsClient.getCallerIdentity();
            String localAccount = response.account();
            String arn = response.arn();
            String userId = response.userId();
            ParsedArnIdentity parsed = parseIdentityFromArn(arn);

            if (expectedAccountId != null && !expectedAccountId.isBlank()
                    && !expectedAccountId.trim().equals(localAccount)) {
                return new ValidationResult(
                        false,
                        "ERROR",
                        "ACCOUNT_MISMATCH",
                        localAccount,
                        arn,
                        userId,
                        parsed.identityName(),
                        parsed.identityType(),
                        displayProfile,
                        region.id(),
                        String.format("Authenticated AWS profile '%s' belongs to account %s, but expected %s.",
                                displayProfile, localAccount, expectedAccountId.trim()),
                        verifiedAt
                );
            }

            return new ValidationResult(
                    true,
                    "CONNECTED",
                    null,
                    localAccount,
                    arn,
                    userId,
                    parsed.identityName(),
                    parsed.identityType(),
                    displayProfile,
                    region.id(),
                    String.format("STS GetCallerIdentity verified via profile '%s' (%s).",
                            displayProfile, parsed.identityName() != null ? parsed.identityName() : arn),
                    verifiedAt
            );
        } catch (Exception e) {
            ClassifiedError classified = classifyAwsException(e, displayProfile);
            log.warn("AWS STS GetCallerIdentity failed [profile={}, category={}]: {}",
                    displayProfile, classified.errorCategory(), classified.message());
            return new ValidationResult(
                    false,
                    "ERROR",
                    classified.errorCategory(),
                    expectedAccountId,
                    null,
                    null,
                    null,
                    null,
                    displayProfile,
                    region.id(),
                    classified.message(),
                    verifiedAt
            );
        }
    }

    public static ClassifiedError classifyAwsException(Throwable e, String profileName) {
        if (e == null) {
            return new ClassifiedError("UNKNOWN_ERROR", "Unknown AWS verification error.");
        }

        String profileLabel = (profileName != null && !profileName.isBlank()) ? profileName : "default";

        if (e instanceof StsException stsEx) {
            String code = stsEx.awsErrorDetails() != null && stsEx.awsErrorDetails().errorCode() != null
                    ? stsEx.awsErrorDetails().errorCode()
                    : "";
            String awsMsg = stsEx.awsErrorDetails() != null && stsEx.awsErrorDetails().errorMessage() != null
                    ? stsEx.awsErrorDetails().errorMessage()
                    : stsEx.getMessage();

            String lowerCode = code.toLowerCase();
            String lowerMsg = awsMsg != null ? awsMsg.toLowerCase() : "";

            if (lowerCode.contains("expired") || lowerMsg.contains("expired")) {
                return new ClassifiedError(
                        "EXPIRED_CREDENTIALS",
                        "AWS credentials have expired (" + code + "). Refresh your AWS CLI session or access keys for profile '" + profileLabel + "'."
                );
            }
            if (lowerCode.contains("invalidclienttokenid") || lowerCode.contains("signaturedoesnotmatch")
                    || lowerCode.contains("unrecognizedclient") || lowerMsg.contains("security token included in the request is invalid")) {
                return new ClassifiedError(
                        "INVALID_CREDENTIALS",
                        "Invalid AWS credentials rejected by STS (" + code + "). Verify AWS CLI profile '" + profileLabel + "'."
                );
            }
            if (lowerCode.contains("accessdenied") || lowerMsg.contains("not authorized") || lowerMsg.contains("access denied")) {
                return new ClassifiedError(
                        "ACCESS_DENIED",
                        "AWS IAM permissions missing for STS operation (" + code + "): " + awsMsg
                );
            }
            if (lowerCode.contains("malformedpolicy") || lowerCode.contains("validationerror")) {
                return new ClassifiedError(
                        "ROLE_INVALID",
                        "Invalid IAM role or STS configuration (" + code + "): " + awsMsg
                );
            }

            return new ClassifiedError(
                    "STS_ERROR",
                    "AWS STS error" + (!code.isBlank() ? " (" + code + ")" : "") + ": " + awsMsg
            );
        }

        if (hasCause(e, UnknownHostException.class) || hasCause(e, ConnectException.class)
                || hasCause(e, SocketTimeoutException.class) || hasCause(e, IOException.class)) {
            return new ClassifiedError(
                    "NETWORK_ERROR",
                    "Network error reaching AWS STS endpoint. Check internet connectivity, DNS, or firewall settings."
            );
        }

        String msg = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
        String lower = msg.toLowerCase();

        if (lower.contains("profile") && (lower.contains("could not be found") || lower.contains("not found") || lower.contains("no credentials"))) {
            return new ClassifiedError(
                    "PROFILE_NOT_FOUND",
                    "AWS CLI profile '" + profileLabel + "' was not found or has no credentials in your local AWS credentials/config files. Run: aws configure --profile " + profileLabel
            );
        }

        if (lower.contains("unable to load credentials")) {
            return new ClassifiedError(
                    "INVALID_CREDENTIALS",
                    "No valid AWS credentials found for profile '" + profileLabel + "'. Configure AWS_PROFILE or run: aws configure --profile " + profileLabel
            );
        }

        if (e instanceof SdkClientException) {
            return new ClassifiedError(
                    "NETWORK_ERROR",
                    "AWS SDK client error: " + msg
            );
        }

        return new ClassifiedError("ERROR", "AWS connection verification failed: " + msg);
    }

    static ParsedArnIdentity parseIdentityFromArn(String arn) {
        if (arn == null || arn.isBlank()) {
            return new ParsedArnIdentity("UNKNOWN", null);
        }
        String[] parts = arn.split(":", 6);
        if (parts.length < 6) {
            return new ParsedArnIdentity("UNKNOWN", arn);
        }
        String resource = parts[5];
        if (resource.startsWith("user/")) {
            String name = resource.substring("user/".length());
            int lastSlash = name.lastIndexOf('/');
            return new ParsedArnIdentity("IAM_USER", lastSlash >= 0 ? name.substring(lastSlash + 1) : name);
        }
        if (resource.startsWith("assumed-role/")) {
            String rest = resource.substring("assumed-role/".length());
            return new ParsedArnIdentity("ASSUMED_ROLE", rest);
        }
        if (resource.startsWith("role/")) {
            String rest = resource.substring("role/".length());
            return new ParsedArnIdentity("IAM_ROLE", rest);
        }
        if ("root".equals(resource)) {
            return new ParsedArnIdentity("ROOT", "root");
        }
        return new ParsedArnIdentity("IAM_IDENTITY", resource);
    }

    private static String extractAccountIdFromArn(String arn) {
        if (arn == null || arn.isBlank()) {
            return "";
        }
        String[] parts = arn.split(":");
        return parts.length > 4 ? parts[4] : "";
    }

    private static boolean hasCause(Throwable t, Class<? extends Throwable> type) {
        Throwable curr = t;
        int depth = 0;
        while (curr != null && depth < 10) {
            if (type.isInstance(curr)) {
                return true;
            }
            curr = curr.getCause();
            depth++;
        }
        return false;
    }

    private Region resolveRegion(String regionName) {
        if (regionName != null && !regionName.isBlank()) {
            try {
                return Region.of(regionName.trim());
            } catch (Exception e) {
                log.warn("Invalid region '{}', falling back to configured region", regionName);
            }
        }
        return awsClientProvider.getConfiguredRegion();
    }
}
