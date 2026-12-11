package com.cspm.backened;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.audit.AuditLog;
import com.cspm.backened.audit.AuditLogRepository;
import com.cspm.backened.aws.AwsFullScanService;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountRepository;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;
import com.cspm.backened.dashboard.DashboardResponse;
import com.cspm.backened.dashboard.DashboardService;
import com.cspm.backened.remediation.RemediationService;
import com.cspm.backened.scan.ScanHistory;
import com.cspm.backened.scan.ScanHistoryRepository;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class CspmBackenedApplicationTests {

    @Autowired(required = false)
    private AwsFullScanService awsFullScanService;

    @Autowired
    private CloudAccountRepository cloudAccountRepository;

    @Autowired
    private CloudResourceRepository cloudResourceRepository;

    @Autowired
    private FindingRepository findingRepository;

    @Autowired
    private ScanHistoryRepository scanHistoryRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private DashboardService dashboardService;

    @Autowired
    private RemediationService remediationService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    @DisplayName("Context Loads: Verifies application context and core beans initialize successfully")
    void contextLoads() {
        assertNotNull(cloudAccountRepository);
        assertNotNull(findingRepository);
        assertNotNull(dashboardService);
        assertNotNull(remediationService);
    }

    @Test
    @Transactional
    @DisplayName("Tenant Isolation: Verifies that User A never sees User B's cloud data even if empty")
    void testTenantIsolation() {
        // Create user A
        user userA = new user();
        userA.setEmail("tenantA_" + System.currentTimeMillis() + "@test.local");
        userA.setName("Tenant A");
        userA.setPassword(passwordEncoder.encode("Secret123!"));
        userA.setRole("USER");
        userRepository.save(userA);

        // Create user B
        user userB = new user();
        userB.setEmail("tenantB_" + System.currentTimeMillis() + "@test.local");
        userB.setName("Tenant B");
        userB.setPassword(passwordEncoder.encode("Secret123!"));
        userB.setRole("USER");
        userRepository.save(userB);

        // Assign a cloud account and resource to User A
        CloudAccount accountA = new CloudAccount();
        accountA.setAccountName("Tenant A Account");
        accountA.setAccountIdentifier("111122223333");
        accountA.setProvider("AWS");
        accountA.setRegion("us-east-1");
        accountA.setOwner(userA);
        cloudAccountRepository.save(accountA);

        CloudResource resA = new CloudResource();
        resA.setResourceId("i-tenant-a-01");
        resA.setResourceType("EC2");
        resA.setResourceName("tenant-a-web");
        resA.setRegion("us-east-1");
        resA.setStatus("RUNNING");
        resA.setConfiguration("{\"instanceId\":\"i-tenant-a-01\"}");
        resA.setCloudAccount(accountA);
        cloudResourceRepository.save(resA);

        // Verify User B has 0 accounts and 0 resources
        List<CloudAccount> userBAccounts = cloudAccountRepository.findByOwner(userB);
        assertEquals(0, userBAccounts.size(), "User B must have 0 accounts");

        List<CloudResource> userBResources = cloudResourceRepository.findByCloudAccount_Owner_Email(userB.getEmail());
        assertEquals(0, userBResources.size(), "User B must have 0 resources");

        // Dashboard for User B must show totalResources = 0 and NOT leak User A's data
        DashboardResponse userBDashboard = dashboardService.getDashboard(userB.getEmail());
        assertEquals(0, userBDashboard.getTotalResources(), "Tenant B dashboard must show 0 resources");
        assertEquals(0, userBDashboard.getTotalFindings(), "Tenant B dashboard must show 0 findings");
    }

    @Test
    @Transactional
    @DisplayName("Remediation Preview: Verifies allowlisted preview generation for S3 public access")
    void testRemediationPreview() {
        user owner = new user();
        owner.setEmail("remediation_tester_" + System.currentTimeMillis() + "@test.local");
        owner.setName("Remediation Tester");
        owner.setPassword(passwordEncoder.encode("Secret123!"));
        owner.setRole("USER");
        userRepository.save(owner);

        CloudAccount account = new CloudAccount();
        account.setAccountName("Remediation AWS");
        account.setAccountIdentifier("999988887777");
        account.setProvider("AWS");
        account.setRegion("us-east-1");
        account.setRoleArn("arn:aws:iam::999988887777:role/SentinelScanRole");
        account.setRemediationRoleArn("arn:aws:iam::999988887777:role/SentinelRemediationRole");
        account.setOwner(owner);
        cloudAccountRepository.save(account);

        CloudResource bucket = new CloudResource();
        bucket.setResourceId("my-sensitive-public-bucket");
        bucket.setResourceType("S3");
        bucket.setResourceName("my-sensitive-public-bucket");
        bucket.setRegion("us-east-1");
        bucket.setStatus("ACTIVE");
        bucket.setConfiguration("{\"bucketName\":\"my-sensitive-public-bucket\"}");
        bucket.setCloudAccount(account);
        cloudResourceRepository.save(bucket);

        Finding finding = new Finding();
        finding.setCloudResource(bucket);
        finding.setRuleId("CSPM-S3-001");
        finding.setTitle("S3 Bucket Confirmed Publicly Accessible");
        finding.setDescription("Bucket policy grants public access");
        finding.setSeverity("CRITICAL");
        finding.setStatus("OPEN");
        finding.setEvidence("{\"bucketName\":\"my-sensitive-public-bucket\",\"policyIsPublic\":true}");
        finding.setFirstSeen(LocalDateTime.now());
        finding.setLastSeen(LocalDateTime.now());
        Finding savedFinding = findingRepository.save(finding);

        // Get preview
        RemediationService.RemediationPreviewDto preview = remediationService.getPreview(savedFinding.getId(), owner.getEmail());
        assertNotNull(preview);
        assertEquals("ENABLE_S3_BLOCK_PUBLIC_ACCESS", preview.actionType());
        assertTrue(preview.canAutomate());
        assertEquals("arn:aws:iam::999988887777:role/SentinelRemediationRole", preview.roleArnToUse());
        assertTrue(preview.requiredPermissions().contains("s3:PutBucketPublicAccessBlock"));
    }

    /**
     * Explicit Manual Live AWS Integration Test.
     * Disabled in automated local/CI test runs so tests do NOT require AWS credentials.
     * To run manually on a verified sandbox account: remove @Disabled and supply AWS credentials.
     */
    @Test
    @Disabled("Explicit live AWS integration test for sandbox accounts only. Run manually with active AWS credentials.")
    @Transactional
    void testLiveAwsScanExecution() {
        System.out.println("========== EXPLICIT LIVE END-TO-END AWS SCAN ==========");
        if (awsFullScanService != null) {
            AwsFullScanService.FullScanResult result = awsFullScanService.runFullAwsScan("admin@cspm.com", "us-east-1");
            assertNotNull(result, "Scan result must not be null");
            System.out.println("Scan ID: " + result.scanId());
            System.out.println("AWS Account ID: " + result.accountId());
            System.out.println("Scan Status: " + result.status());
        }
    }
}
