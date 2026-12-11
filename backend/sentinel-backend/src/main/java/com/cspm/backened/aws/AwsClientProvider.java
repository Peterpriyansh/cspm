package com.cspm.backened.aws;

import com.cspm.backened.cloud.CloudAccount;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.auth.credentials.AwsCredentialsProvider;
import software.amazon.awssdk.auth.credentials.AwsSessionCredentials;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.ProfileCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.cloudtrail.CloudTrailClient;
import software.amazon.awssdk.services.ec2.Ec2Client;
import software.amazon.awssdk.services.iam.IamClient;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.sts.StsClient;
import software.amazon.awssdk.services.sts.model.AssumeRoleRequest;
import software.amazon.awssdk.services.sts.model.AssumeRoleResponse;
import software.amazon.awssdk.services.sts.model.Credentials;

import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@Component
public class AwsClientProvider {

    private static final Logger log = LoggerFactory.getLogger(AwsClientProvider.class);

    private final String configuredProfile;
    private final String configuredRegion;

    private record CachedSession(
            AwsCredentialsProvider provider,
            Instant expiresAt
    ) {
        boolean isValid() {
            // Valid if expiration is more than 2 minutes in the future
            return expiresAt != null && Instant.now().isBefore(expiresAt.minusSeconds(120));
        }
    }

    private final ConcurrentMap<String, CachedSession> sessionCache = new ConcurrentHashMap<>();

    public AwsClientProvider() {
        this("", "us-east-1");
    }

    @Autowired
    public AwsClientProvider(
            @Value("${app.aws.profile:}") String configuredProfile,
            @Value("${app.aws.region:us-east-1}") String configuredRegion) {
        this.configuredProfile = configuredProfile != null ? configuredProfile.trim() : "";
        this.configuredRegion = (configuredRegion != null && !configuredRegion.isBlank())
                ? configuredRegion.trim()
                : "us-east-1";
    }

    /**
     * Returns the effective AWS CLI profile name from AWS_PROFILE environment variable
     * or Spring property app.aws.profile (null if using the default SDK credential chain).
     */
    public String getConfiguredProfile() {
        String envProfile = System.getenv("AWS_PROFILE");
        if (envProfile != null && !envProfile.isBlank()) {
            return envProfile.trim();
        }
        return (configuredProfile != null && !configuredProfile.isBlank()) ? configuredProfile : null;
    }

    /**
     * Returns the effective AWS Region from AWS_REGION environment variable or app.aws.region.
     */
    public Region getConfiguredRegion() {
        String envRegion = System.getenv("AWS_REGION");
        String raw = (envRegion != null && !envRegion.isBlank()) ? envRegion.trim() : configuredRegion;
        if (raw == null || raw.isBlank()) {
            return Region.US_EAST_1;
        }
        try {
            return Region.of(raw);
        } catch (Exception e) {
            log.warn("Invalid AWS region '{}', falling back to us-east-1", raw);
            return Region.US_EAST_1;
        }
    }

    public String resolveEffectiveProfile(CloudAccount account) {
        if (account != null && account.getAwsProfile() != null && !account.getAwsProfile().isBlank()) {
            return account.getAwsProfile().trim();
        }
        return getConfiguredProfile();
    }

    public String resolveDisplayProfileName(String requestedProfile) {
        String effective = (requestedProfile != null && !requestedProfile.isBlank())
                ? requestedProfile.trim()
                : getConfiguredProfile();
        return (effective != null && !effective.isBlank()) ? effective : "default-chain";
    }

    public Region resolveEffectiveRegion(CloudAccount account, String requestedRegion) {
        if (requestedRegion != null && !requestedRegion.isBlank()) {
            return Region.of(requestedRegion.trim());
        }
        if (account != null && account.getRegion() != null && !account.getRegion().isBlank()) {
            return Region.of(account.getRegion().trim());
        }
        return getConfiguredRegion();
    }

    /**
     * Resolves the base AWS credentials provider using the requested named profile,
     * configured AWS_PROFILE / app.aws.profile, or AWS SDK DefaultCredentialsProvider chain.
     * Never hardcodes or logs AWS credentials.
     */
    public AwsCredentialsProvider resolveBaseCredentialsProvider(String requestedProfile) {
        boolean explicitRequest = requestedProfile != null && !requestedProfile.isBlank();
        String profile = explicitRequest ? requestedProfile.trim() : getConfiguredProfile();

        if (profile != null && !profile.isBlank()) {
            // In containerized/EC2 deployments where static env creds exist and no explicit profile override was forced
            if (!explicitRequest && hasEnvCredentials() && isBlank(System.getenv("AWS_PROFILE"))) {
                return DefaultCredentialsProvider.create();
            }
            return ProfileCredentialsProvider.builder()
                    .profileName(profile)
                    .build();
        }

        return DefaultCredentialsProvider.create();
    }

    public StsClient createStsClient(String requestedProfile, Region region) {
        Region effectiveRegion = region != null ? region : getConfiguredRegion();
        return StsClient.builder()
                .region(effectiveRegion)
                .credentialsProvider(resolveBaseCredentialsProvider(requestedProfile))
                .build();
    }

    /**
     * Resolves credentials provider for scanning. Uses STS AssumeRole if a roleArn is configured
     * on the CloudAccount, or falls back to the named AWS CLI profile / DefaultCredentialsProvider.
     */
    public AwsCredentialsProvider getScanCredentialsProvider(CloudAccount account, Region region) {
        Region effectiveRegion = region != null ? region : resolveEffectiveRegion(account, null);
        String effectiveProfile = resolveEffectiveProfile(account);
        if (account != null && account.getRoleArn() != null && !account.getRoleArn().isBlank()) {
            return getOrCreateAssumeRoleCredentials(
                    effectiveProfile,
                    account.getRoleArn(),
                    account.getExternalId(),
                    "sentinel-scan-session",
                    effectiveRegion
            );
        }
        return resolveBaseCredentialsProvider(effectiveProfile);
    }

    /**
     * Resolves credentials provider for remediation. Uses the dedicated remediationRoleArn
     * if configured, or the scan roleArn, or the named AWS CLI profile / DefaultCredentialsProvider.
     */
    public AwsCredentialsProvider getRemediationCredentialsProvider(CloudAccount account, Region region) {
        Region effectiveRegion = region != null ? region : resolveEffectiveRegion(account, null);
        String effectiveProfile = resolveEffectiveProfile(account);
        if (account != null && account.getRemediationRoleArn() != null && !account.getRemediationRoleArn().isBlank()) {
            return getOrCreateAssumeRoleCredentials(
                    effectiveProfile,
                    account.getRemediationRoleArn(),
                    account.getExternalId(),
                    "sentinel-remediation-session",
                    effectiveRegion
            );
        }
        if (account != null && account.getRoleArn() != null && !account.getRoleArn().isBlank()) {
            return getOrCreateAssumeRoleCredentials(
                    effectiveProfile,
                    account.getRoleArn(),
                    account.getExternalId(),
                    "sentinel-remediation-fallback",
                    effectiveRegion
            );
        }
        return resolveBaseCredentialsProvider(effectiveProfile);
    }

    public void evictCachedSessions(CloudAccount account) {
        if (account == null) {
            return;
        }
        if (account.getRoleArn() != null && !account.getRoleArn().isBlank()) {
            String target = account.getRoleArn().trim();
            sessionCache.keySet().removeIf(k -> k.contains(target));
        }
        if (account.getRemediationRoleArn() != null && !account.getRemediationRoleArn().isBlank()) {
            String target = account.getRemediationRoleArn().trim();
            sessionCache.keySet().removeIf(k -> k.contains(target));
        }
    }

    private AwsCredentialsProvider getOrCreateAssumeRoleCredentials(
            String profileName,
            String roleArn,
            String externalId,
            String sessionName,
            Region region) {

        String cacheKey = (profileName != null ? profileName : "")
                + "::" + roleArn.trim()
                + "::" + (externalId != null ? externalId.trim() : "")
                + "::" + sessionName
                + "::" + region.id();

        CachedSession cached = sessionCache.get(cacheKey);
        if (cached != null && cached.isValid()) {
            return cached.provider();
        }

        log.info("Requesting temporary STS AssumeRole credentials for role '{}' using profile '{}'",
                roleArn, resolveDisplayProfileName(profileName));
        try (StsClient stsClient = createStsClient(profileName, region)) {
            AssumeRoleRequest.Builder reqBuilder = AssumeRoleRequest.builder()
                    .roleArn(roleArn.trim())
                    .roleSessionName(sessionName)
                    .durationSeconds(1800); // 30 minutes temporary credentials

            if (externalId != null && !externalId.isBlank()) {
                reqBuilder.externalId(externalId.trim());
            }

            AssumeRoleResponse response = stsClient.assumeRole(reqBuilder.build());
            Credentials creds = response.credentials();

            AwsCredentialsProvider provider = StaticCredentialsProvider.create(
                    AwsSessionCredentials.create(
                            creds.accessKeyId(),
                            creds.secretAccessKey(),
                            creds.sessionToken()
                    )
            );

            sessionCache.put(cacheKey, new CachedSession(provider, creds.expiration()));
            return provider;
        }
    }

    public Ec2Client createEc2Client(CloudAccount account, Region region) {
        Region effectiveRegion = region != null ? region : resolveEffectiveRegion(account, null);
        return Ec2Client.builder()
                .region(effectiveRegion)
                .credentialsProvider(getScanCredentialsProvider(account, effectiveRegion))
                .build();
    }

    public Ec2Client createEc2Client(Region region) {
        return createEc2Client(null, region);
    }

    public S3Client createS3Client(CloudAccount account, Region region) {
        Region effectiveRegion = region != null ? region : resolveEffectiveRegion(account, null);
        return S3Client.builder()
                .region(effectiveRegion)
                .credentialsProvider(getScanCredentialsProvider(account, effectiveRegion))
                .build();
    }

    public S3Client createS3Client(Region region) {
        return createS3Client(null, region);
    }

    public IamClient createIamClient(CloudAccount account) {
        return IamClient.builder()
                .region(Region.AWS_GLOBAL)
                .credentialsProvider(getScanCredentialsProvider(account, getConfiguredRegion()))
                .build();
    }

    public IamClient createIamClient() {
        return createIamClient(null);
    }

    public CloudTrailClient createCloudTrailClient(CloudAccount account, Region region) {
        Region effectiveRegion = region != null ? region : resolveEffectiveRegion(account, null);
        return CloudTrailClient.builder()
                .region(effectiveRegion)
                .credentialsProvider(getScanCredentialsProvider(account, effectiveRegion))
                .build();
    }

    public CloudTrailClient createCloudTrailClient(Region region) {
        return createCloudTrailClient(null, region);
    }

    public Ec2Client createRemediationEc2Client(CloudAccount account, Region region) {
        Region effectiveRegion = region != null ? region : resolveEffectiveRegion(account, null);
        return Ec2Client.builder()
                .region(effectiveRegion)
                .credentialsProvider(getRemediationCredentialsProvider(account, effectiveRegion))
                .build();
    }

    public S3Client createRemediationS3Client(CloudAccount account, Region region) {
        Region effectiveRegion = region != null ? region : resolveEffectiveRegion(account, null);
        return S3Client.builder()
                .region(effectiveRegion)
                .credentialsProvider(getRemediationCredentialsProvider(account, effectiveRegion))
                .build();
    }

    public CloudTrailClient createRemediationCloudTrailClient(CloudAccount account, Region region) {
        Region effectiveRegion = region != null ? region : resolveEffectiveRegion(account, null);
        return CloudTrailClient.builder()
                .region(effectiveRegion)
                .credentialsProvider(getRemediationCredentialsProvider(account, effectiveRegion))
                .build();
    }

    private static boolean hasEnvCredentials() {
        return !isBlank(System.getenv("AWS_ACCESS_KEY_ID")) && !isBlank(System.getenv("AWS_SECRET_ACCESS_KEY"));
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
