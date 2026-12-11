package com.cspm.backened.Rules;

import com.cspm.backened.cloud.CloudResource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class EvaluatorRulesTest {

    private Ec2SshOpenEvaluator ec2Evaluator;
    private S3PublicExposureEvaluator s3Evaluator;
    private IamMfaPostureEvaluator iamEvaluator;
    private CloudTrailLoggingEvaluator cloudTrailEvaluator;
    private EbsBackupEvaluator ebsEvaluator;
    private Ec2ImdsV2Evaluator imdsV2Evaluator;
    private S3VersioningEvaluator s3VersioningEvaluator;

    @BeforeEach
    void setUp() {
        ec2Evaluator = new Ec2SshOpenEvaluator();
        s3Evaluator = new S3PublicExposureEvaluator();
        iamEvaluator = new IamMfaPostureEvaluator();
        cloudTrailEvaluator = new CloudTrailLoggingEvaluator();
        ebsEvaluator = new EbsBackupEvaluator();
        imdsV2Evaluator = new Ec2ImdsV2Evaluator();
        s3VersioningEvaluator = new S3VersioningEvaluator();
    }

    @Test
    @DisplayName("CSPM-EC2-001: Should flag security group with port 22 open to 0.0.0.0/0")
    void testEc2SshOpenToInternet() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("SECURITY_GROUP");
        resource.setResourceId("sg-test-01");
        resource.setResourceName("launch-wizard-1");
        resource.setRegion("us-east-1");
        resource.setConfiguration("{\"groupId\":\"sg-test-01\",\"inboundRules\":[{\"protocol\":\"tcp\",\"fromPort\":22,\"toPort\":22,\"publicIpv4\":true}]}");

        RuleEvaluationResult result = ec2Evaluator.evaluateRule(resource);
        assertTrue(result.isViolated());
        assertEquals("CSPM-EC2-001", result.getRuleId());
        assertEquals("CRITICAL", result.getSeverity());
        assertTrue(result.getEvidence().contains("0.0.0.0/0"));
        assertNotNull(result.getRemediation());
    }

    @Test
    @DisplayName("CSPM-EC2-001: Should pass security group with internal CIDR only")
    void testEc2SshInternalOnly() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("SECURITY_GROUP");
        resource.setResourceId("sg-test-safe");
        resource.setConfiguration("{\"groupId\":\"sg-test-safe\",\"inboundRules\":[{\"protocol\":\"tcp\",\"fromPort\":22,\"toPort\":22,\"publicIpv4\":false}]}");

        RuleEvaluationResult result = ec2Evaluator.evaluateRule(resource);
        assertFalse(result.isViolated());
    }

    @Test
    @DisplayName("CSPM-S3-001: Should flag S3 bucket with public policy or ACL as CRITICAL")
    void testS3ConfirmedPublicAccess() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("S3");
        resource.setResourceId("public-data-bucket");
        resource.setResourceName("public-data-bucket");
        resource.setConfiguration("{\"bucketName\":\"public-data-bucket\",\"policyIsPublic\":true,\"publicAccessBlock\":{\"blockPublicAcls\":false,\"ignorePublicAcls\":false,\"blockPublicPolicy\":false,\"restrictPublicBuckets\":false}}");

        RuleEvaluationResult result = s3Evaluator.evaluateRule(resource);
        assertTrue(result.isViolated());
        assertEquals("CSPM-S3-001", result.getRuleId());
        assertEquals("CRITICAL", result.getSeverity());
        assertTrue(result.getEvidence().contains("public-data-bucket"));
    }

    @Test
    @DisplayName("CSPM-S3-002: Should flag S3 bucket when public access block is incomplete but not yet public")
    void testS3PublicAccessBlockIncomplete() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("S3");
        resource.setResourceId("my-leaky-bucket");
        resource.setResourceName("my-leaky-bucket");
        resource.setConfiguration("{\"bucketName\":\"my-leaky-bucket\",\"policyIsPublic\":false,\"publicAccessBlock\":{\"blockPublicAcls\":false,\"ignorePublicAcls\":true,\"blockPublicPolicy\":false,\"restrictPublicBuckets\":true}}");

        RuleEvaluationResult result = s3Evaluator.evaluateRule(resource);
        assertTrue(result.isViolated());
        assertEquals("CSPM-S3-002", result.getRuleId());
        assertEquals("HIGH", result.getSeverity());
        assertTrue(result.getEvidence().contains("my-leaky-bucket"));
    }

    @Test
    @DisplayName("CSPM-S3-001: Should pass S3 bucket when all public access block settings are enabled")
    void testS3PublicAccessBlockEnabled() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("S3");
        resource.setResourceId("my-secure-bucket");
        resource.setResourceName("my-secure-bucket");
        resource.setConfiguration("{\"bucketName\":\"my-secure-bucket\",\"encryptionEnabled\":true,\"publicAccessBlock\":{\"blockPublicAcls\":true,\"ignorePublicAcls\":true,\"blockPublicPolicy\":true,\"restrictPublicBuckets\":true}}");

        RuleEvaluationResult result = s3Evaluator.evaluateRule(resource);
        assertFalse(result.isViolated());
    }

    @Test
    @DisplayName("CSPM-S3: Should not mark pass when permission is denied reading S3")
    void testS3PermissionDeniedNotPassed() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("S3");
        resource.setResourceId("forbidden-bucket");
        resource.setResourceName("forbidden-bucket");
        resource.setConfiguration("{\"bucketName\":\"forbidden-bucket\",\"permissionDenied\":true,\"note\":\"AccessDenied on GetPublicAccessBlock\"}");

        RuleEvaluationResult result = s3Evaluator.evaluateRule(resource);
        assertFalse(result.isPassed(), "Must never pass when permission is denied");
        assertTrue(result.isNotEvaluated());
    }

    @Test
    @DisplayName("CSPM-IAM-001: Should flag IAM user without active MFA")
    void testIamUserMissingMfa() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("IAM_USER");
        resource.setResourceId("dev-admin");
        resource.setResourceName("dev-admin");
        resource.setConfiguration("{\"userName\":\"dev-admin\",\"arn\":\"arn:aws:iam::123:user/dev-admin\",\"mfaActive\":false,\"mfaDevicesCount\":0}");

        RuleEvaluationResult result = iamEvaluator.evaluateRule(resource);
        assertTrue(result.isViolated());
        assertEquals("CSPM-IAM-001", result.getRuleId());
        assertEquals("HIGH", result.getSeverity());
        assertTrue(result.getEvidence().contains("mfaActive"));
    }

    @Test
    @DisplayName("CSPM-IAM-001: Should pass IAM user with active MFA")
    void testIamUserWithMfa() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("IAM_USER");
        resource.setResourceId("secure-admin");
        resource.setResourceName("secure-admin");
        resource.setConfiguration("{\"userName\":\"secure-admin\",\"arn\":\"arn:aws:iam::123:user/secure-admin\",\"mfaActive\":true,\"mfaDevicesCount\":1}");

        RuleEvaluationResult result = iamEvaluator.evaluateRule(resource);
        assertFalse(result.isViolated());
    }

    @Test
    @DisplayName("CSPM-CT-002: Should flag missing CloudTrail when account has 0 trails")
    void testMissingCloudTrailDetected() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("CLOUDTRAIL_CONFIG");
        resource.setResourceId("cloudtrail-account-123456789012");
        resource.setConfiguration("{\"accountId\":\"123456789012\",\"trailsCount\":0,\"isLogging\":false}");

        RuleEvaluationResult result = cloudTrailEvaluator.evaluateRule(resource);
        assertTrue(result.isViolated());
        assertEquals("CSPM-CT-002", result.getRuleId());
        assertEquals("CRITICAL", result.getSeverity());
        assertTrue(result.getDescription().contains("No CloudTrail trails"));
    }

    @Test
    @DisplayName("CSPM-CT-001: Should flag CloudTrail trail when logging is stopped")
    void testCloudTrailLoggingStopped() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("CLOUDTRAIL");
        resource.setResourceId("main-audit-trail");
        resource.setResourceName("main-audit-trail");
        resource.setConfiguration("{\"trailName\":\"main-audit-trail\",\"isMultiRegionTrail\":true,\"isLogging\":false}");

        RuleEvaluationResult result = cloudTrailEvaluator.evaluateRule(resource);
        assertTrue(result.isViolated());
        assertEquals("CSPM-CT-001", result.getRuleId());
        assertEquals("HIGH", result.getSeverity());
    }

    @Test
    @DisplayName("CSPM-CT-001: Should pass active multi-region CloudTrail trail")
    void testCloudTrailActiveMultiRegion() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("CLOUDTRAIL");
        resource.setResourceId("prod-audit-trail");
        resource.setResourceName("prod-audit-trail");
        resource.setConfiguration("{\"trailName\":\"prod-audit-trail\",\"isMultiRegionTrail\":true,\"isLogging\":true}");

        RuleEvaluationResult result = cloudTrailEvaluator.evaluateRule(resource);
        assertFalse(result.isViolated());
    }

    @Test
    @DisplayName("CSPM-BAK-001: Should flag unencrypted EBS volume lacking backup")
    void testEbsUnencryptedNoBackup() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("EBS_VOLUME");
        resource.setResourceId("vol-0123456789abcdef0");
        resource.setConfiguration("{\"volumeId\":\"vol-0123456789abcdef0\",\"encrypted\":false,\"snapshotId\":\"\",\"sizeGb\":50}");

        RuleEvaluationResult result = ebsEvaluator.evaluateRule(resource);
        assertTrue(result.isViolated());
        assertEquals("CSPM-BAK-001", result.getRuleId());
        assertEquals("HIGH", result.getSeverity());
    }

    @Test
    @DisplayName("CSPM-BAK-001: Should pass encrypted EBS volume with recovery snapshot")
    void testEbsEncryptedWithBackup() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("EBS_VOLUME");
        resource.setResourceId("vol-safe");
        resource.setConfiguration("{\"volumeId\":\"vol-safe\",\"encrypted\":true,\"snapshotId\":\"snap-012345\",\"sizeGb\":100}");

        RuleEvaluationResult result = ebsEvaluator.evaluateRule(resource);
        assertFalse(result.isViolated());
    }

    @Test
    @DisplayName("CSPM-EC2-003: Should flag EC2 instance when IMDSv2 is not required")
    void testEc2ImdsV2Optional() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("EC2");
        resource.setResourceId("i-0abc1234def5678");
        resource.setConfiguration("{\"instanceId\":\"i-0abc1234def5678\",\"state\":\"running\",\"httpTokens\":\"optional\"}");

        RuleEvaluationResult result = imdsV2Evaluator.evaluateRule(resource);
        assertTrue(result.isViolated());
        assertEquals("CSPM-EC2-003", result.getRuleId());
        assertEquals("HIGH", result.getSeverity());
        assertTrue(result.getEvidence().contains("IMDSv1"));
    }

    @Test
    @DisplayName("CSPM-EC2-003: Should pass EC2 instance when IMDSv2 tokens are required")
    void testEc2ImdsV2Required() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("EC2");
        resource.setResourceId("i-0abc1234def5678");
        resource.setConfiguration("{\"instanceId\":\"i-0abc1234def5678\",\"state\":\"running\",\"httpTokens\":\"required\"}");

        RuleEvaluationResult result = imdsV2Evaluator.evaluateRule(resource);
        assertFalse(result.isViolated());
    }

    @Test
    @DisplayName("CSPM-S3-004: Should flag S3 bucket when versioning is disabled")
    void testS3VersioningDisabled() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("S3");
        resource.setResourceId("my-critical-bucket");
        resource.setResourceName("my-critical-bucket");
        resource.setConfiguration("{\"bucketName\":\"my-critical-bucket\",\"versioningEnabled\":false,\"versioningStatus\":\"Disabled\"}");

        RuleEvaluationResult result = s3VersioningEvaluator.evaluateRule(resource);
        assertTrue(result.isViolated());
        assertEquals("CSPM-S3-004", result.getRuleId());
        assertEquals("MEDIUM", result.getSeverity());
    }

    @Test
    @DisplayName("CSPM-S3-004: Should pass S3 bucket when versioning is enabled")
    void testS3VersioningEnabled() {
        CloudResource resource = new CloudResource();
        resource.setResourceType("S3");
        resource.setResourceId("my-critical-bucket");
        resource.setResourceName("my-critical-bucket");
        resource.setConfiguration("{\"bucketName\":\"my-critical-bucket\",\"versioningEnabled\":true,\"versioningStatus\":\"Enabled\"}");

        RuleEvaluationResult result = s3VersioningEvaluator.evaluateRule(resource);
        assertFalse(result.isViolated());
    }
}
