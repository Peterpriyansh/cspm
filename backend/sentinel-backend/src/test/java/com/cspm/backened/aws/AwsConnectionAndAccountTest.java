package com.cspm.backened.aws;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.audit.AuditLogService;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountRepository;
import com.cspm.backened.cloud.CloudAccountService;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;
import com.cspm.backened.scan.ScanHistory;
import com.cspm.backened.scan.ScanHistoryRepository;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import software.amazon.awssdk.awscore.exception.AwsErrorDetails;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.sts.StsClient;
import software.amazon.awssdk.services.sts.model.AssumeRoleRequest;
import software.amazon.awssdk.services.sts.model.GetCallerIdentityResponse;
import software.amazon.awssdk.services.sts.model.StsException;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.ArgumentMatchers.nullable;
import static org.mockito.Mockito.when;

@SpringBootTest
class AwsConnectionAndAccountTest {

    @Autowired
    private CloudAccountRepository cloudAccountRepository;

    @Autowired
    private CloudResourceRepository cloudResourceRepository;

    @Autowired
    private FindingRepository findingRepository;

    @Autowired
    private ScanHistoryRepository scanHistoryRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AuditLogService auditLogService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    @DisplayName("STS Verification: Dynamically resolves account ID, IAM identity, profile, region, and timestamp")
    void testStsVerificationSuccessAndDynamicIdentity() {
        AwsClientProvider provider = new AwsClientProvider("test-profile", "us-east-1");
        AwsIdentityService identityService = new AwsIdentityService(provider);

        StsClient mockSts = Mockito.mock(StsClient.class);
        when(mockSts.getCallerIdentity()).thenReturn(
                GetCallerIdentityResponse.builder()
                        .account("111122223333")
                        .arn("arn:aws:iam::111122223333:user/test-operator")
                        .userId("AIDATESTUSER12345")
                        .build()
        );

        AwsIdentityService.ValidationResult result = identityService.validateWithStsClient(
                mockSts,
                null,
                null,
                null,
                Region.US_EAST_1,
                "test-profile"
        );

        assertTrue(result.valid());
        assertEquals("CONNECTED", result.status());
        assertNull(result.errorCategory());
        assertEquals("111122223333", result.accountId());
        assertEquals("arn:aws:iam::111122223333:user/test-operator", result.arn());
        assertEquals("test-operator", result.identityName());
        assertEquals("IAM_USER", result.identityType());
        assertEquals("test-profile", result.profileName());
        assertEquals("us-east-1", result.region());
        assertNotNull(result.verifiedAt());
    }

    @Test
    @DisplayName("STS Verification: Invalid and expired credentials return clear error categories")
    void testInvalidAndExpiredCredentialsReturnClearError() {
        AwsClientProvider provider = new AwsClientProvider("bad-profile", "us-east-1");
        AwsIdentityService identityService = new AwsIdentityService(provider);

        // 1. InvalidClientTokenId
        StsClient invalidSts = Mockito.mock(StsClient.class);
        StsException invalidEx = (StsException) StsException.builder()
                .message("The security token included in the request is invalid.")
                .awsErrorDetails(AwsErrorDetails.builder()
                        .errorCode("InvalidClientTokenId")
                        .errorMessage("The security token included in the request is invalid.")
                        .build())
                .build();
        when(invalidSts.getCallerIdentity()).thenThrow(invalidEx);

        AwsIdentityService.ValidationResult invalidRes = identityService.validateWithStsClient(
                invalidSts, null, null, null, Region.US_EAST_1, "bad-profile");
        assertFalse(invalidRes.valid());
        assertEquals("ERROR", invalidRes.status());
        assertEquals("INVALID_CREDENTIALS", invalidRes.errorCategory());
        assertTrue(invalidRes.message().contains("Invalid AWS credentials"));

        // 2. ExpiredToken
        StsClient expiredSts = Mockito.mock(StsClient.class);
        StsException expiredEx = (StsException) StsException.builder()
                .message("The security token included in the request is expired")
                .awsErrorDetails(AwsErrorDetails.builder()
                        .errorCode("ExpiredToken")
                        .errorMessage("The security token included in the request is expired")
                        .build())
                .build();
        when(expiredSts.getCallerIdentity()).thenThrow(expiredEx);

        AwsIdentityService.ValidationResult expiredRes = identityService.validateWithStsClient(
                expiredSts, null, null, null, Region.US_EAST_1, "bad-profile");
        assertFalse(expiredRes.valid());
        assertEquals("ERROR", expiredRes.status());
        assertEquals("EXPIRED_CREDENTIALS", expiredRes.errorCategory());
        assertTrue(expiredRes.message().toLowerCase().contains("expired"));

        // 3. Missing profile
        AwsIdentityService.ValidationResult missingProfileRes =
                identityService.validateConnection(null, null, null, "us-east-1", "nonexistent-profile-xyz-999");
        assertFalse(missingProfileRes.valid());
        assertEquals("ERROR", missingProfileRes.status());
        assertEquals("PROFILE_NOT_FOUND", missingProfileRes.errorCategory());
        assertTrue(missingProfileRes.message().contains("nonexistent-profile-xyz-999"));
    }

    @Test
    @DisplayName("STS Verification: Missing permissions return clear ACCESS_DENIED error")
    void testMissingPermissionsReturnClearError() {
        AwsClientProvider provider = new AwsClientProvider("test-profile", "us-east-1");
        AwsIdentityService identityService = new AwsIdentityService(provider);

        StsClient deniedSts = Mockito.mock(StsClient.class);
        StsException deniedEx = (StsException) StsException.builder()
                .message("User is not authorized to perform: sts:AssumeRole on resource")
                .awsErrorDetails(AwsErrorDetails.builder()
                        .errorCode("AccessDenied")
                        .errorMessage("User is not authorized to perform: sts:AssumeRole on resource")
                        .build())
                .build();
        when(deniedSts.assumeRole(any(AssumeRoleRequest.class))).thenThrow(deniedEx);

        AwsIdentityService.ValidationResult res = identityService.validateWithStsClient(
                deniedSts,
                "111122223333",
                "arn:aws:iam::111122223333:role/MissingPermRole",
                "ext-123",
                Region.US_EAST_1,
                "test-profile"
        );

        assertFalse(res.valid());
        assertEquals("ERROR", res.status());
        assertEquals("ACCESS_DENIED", res.errorCategory());
        assertTrue(res.message().contains("permissions missing"));
    }

    @Test
    @Transactional
    @DisplayName("Account Lifecycle: Prevents duplicates, updates on reconnect, preserves scan history on disconnect")
    void testAccountConnectPreventDuplicatesAndPreserveHistory() {
        user owner = new user();
        owner.setEmail("aws_lifecycle_" + System.currentTimeMillis() + "@sentinel.local");
        owner.setName("AWS Lifecycle Tester");
        owner.setPassword(passwordEncoder.encode("TestPass123!"));
        owner.setRole("USER");
        userRepository.save(owner);

        AwsIdentityService mockIdentity = Mockito.mock(AwsIdentityService.class);
        AwsClientProvider mockProvider = new AwsClientProvider("test-cli-profile", "us-east-1");
        CloudAccountService accountService = new CloudAccountService(
                cloudAccountRepository,
                userRepository,
                mockIdentity,
                mockProvider,
                auditLogService
        );

        when(mockIdentity.validateConnection(isNull(), isNull(), nullable(String.class), eq("us-east-1"), eq("test-cli-profile")))
                .thenReturn(new AwsIdentityService.ValidationResult(
                        true,
                        "CONNECTED",
                        null,
                        "444455556666",
                        "arn:aws:iam::444455556666:user/ci-scanner",
                        "AIDACIUSER",
                        "ci-scanner",
                        "IAM_USER",
                        "test-cli-profile",
                        "us-east-1",
                        "Verified",
                        LocalDateTime.now()
                ));

        // 1. Connect without specifying accountIdentifier -> resolved dynamically from STS
        CloudAccount connected = accountService.createAccount(
                owner.getEmail(),
                "Sandbox AWS",
                "AWS",
                null,
                "us-east-1",
                null,
                null,
                null,
                "test-cli-profile"
        );
        assertEquals("CONNECTED", connected.getStatus());
        assertEquals("444455556666", connected.getAccountIdentifier());
        assertEquals("test-cli-profile", connected.getAwsProfile());
        assertEquals("ci-scanner", connected.getCallerIdentity());
        assertNull(connected.getLastError());

        // Add historical resource, finding, and scan record
        CloudResource res = new CloudResource();
        res.setResourceId("bucket-history-test");
        res.setResourceType("S3");
        res.setResourceName("bucket-history-test");
        res.setRegion("global");
        res.setStatus("ACTIVE");
        res.setConfiguration("{}");
        res.setCloudAccount(connected);
        cloudResourceRepository.save(res);

        Finding finding = new Finding();
        finding.setCloudResource(res);
        finding.setRuleId("CSPM-S3-002");
        finding.setTitle("Test Finding");
        finding.setDescription("Historical finding");
        finding.setSeverity("HIGH");
        finding.setStatus("OPEN");
        finding.setFirstSeen(LocalDateTime.now());
        finding.setLastSeen(LocalDateTime.now());
        findingRepository.save(finding);

        ScanHistory history = new ScanHistory();
        history.setCloudAccount(connected);
        history.setScanScope("us-east-1");
        history.setResourcesScanned(1);
        history.setFindingsCount(1);
        history.setStatus("COMPLETED");
        history.setScannedAt(LocalDateTime.now());
        scanHistoryRepository.save(history);

        // 2. Reconnect same account -> updates existing row instead of creating duplicate
        CloudAccount reconnected = accountService.createAccount(
                owner.getEmail(),
                "Sandbox AWS Updated",
                "AWS",
                null,
                "us-east-1",
                null,
                null,
                null,
                "test-cli-profile"
        );
        assertEquals(connected.getId(), reconnected.getId(), "Must reuse existing account record without duplicates");
        assertEquals(1, cloudAccountRepository.findByOwner(owner).size());

        // 3. Disconnect account -> historical resources, findings, and scan history remain intact
        CloudAccount disconnected = accountService.disconnectAccount(connected.getId(), owner.getEmail());
        assertEquals("DISCONNECTED", disconnected.getStatus());
        assertEquals(1, cloudResourceRepository.findByCloudAccount_Owner_Email(owner.getEmail()).size());
        assertEquals(1, findingRepository.findByCloudResource_CloudAccount_Owner_EmailOrderByLastSeenDesc(owner.getEmail()).size());
        assertEquals(1, scanHistoryRepository.findByCloudAccount_Owner_EmailOrderByScannedAtDesc(owner.getEmail()).size());

        // 4. Re-verify with invalid credentials -> transitions to ERROR with clear lastError while preserving history
        when(mockIdentity.validateConnection(eq("444455556666"), isNull(), nullable(String.class), eq("us-east-1"), eq("test-cli-profile")))
                .thenReturn(new AwsIdentityService.ValidationResult(
                        false,
                        "ERROR",
                        "INVALID_CREDENTIALS",
                        "444455556666",
                        null,
                        null,
                        null,
                        null,
                        "test-cli-profile",
                        "us-east-1",
                        "Invalid AWS credentials rejected by STS.",
                        LocalDateTime.now()
                ));

        CloudAccount errored = accountService.verifyAccount(connected.getId(), owner.getEmail());
        assertEquals("ERROR", errored.getStatus());
        assertTrue(errored.getLastError().contains("Invalid AWS credentials"));
        assertEquals(1, scanHistoryRepository.findByCloudAccount_Owner_EmailOrderByScannedAtDesc(owner.getEmail()).size());

        // 5. Attempting to connect with failing STS throws and does NOT create a CONNECTED row
        when(mockIdentity.validateConnection(isNull(), isNull(), nullable(String.class), eq("us-east-1"), eq("broken-profile")))
                .thenReturn(new AwsIdentityService.ValidationResult(
                        false,
                        "ERROR",
                        "PROFILE_NOT_FOUND",
                        null,
                        null,
                        null,
                        null,
                        null,
                        "broken-profile",
                        "us-east-1",
                        "AWS CLI profile 'broken-profile' was not found.",
                        LocalDateTime.now()
                ));

        RuntimeException ex = assertThrows(RuntimeException.class, () ->
                accountService.createAccount(owner.getEmail(), "Broken", "AWS", null, "us-east-1", null, null, null, "broken-profile"));
        assertTrue(ex.getMessage().contains("broken-profile"));
        assertEquals(1, cloudAccountRepository.findByOwner(owner).size());
    }

    @Test
    @DisplayName("Exception Classifier: Network errors return NETWORK_ERROR category")
    void testNetworkExceptionClassification() {
        SdkClientException netEx = SdkClientException.builder()
                .message("Unable to execute HTTP request: sts.us-east-1.amazonaws.com")
                .cause(new java.net.UnknownHostException("sts.us-east-1.amazonaws.com"))
                .build();

        AwsIdentityService.ClassifiedError classified = AwsIdentityService.classifyAwsException(netEx, "cspm-new");
        assertEquals("NETWORK_ERROR", classified.errorCategory());
        assertTrue(classified.message().toLowerCase().contains("network error"));
    }
}
