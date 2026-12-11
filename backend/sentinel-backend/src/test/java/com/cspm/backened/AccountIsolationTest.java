package com.cspm.backened;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.Findings.GlobalFindingController;
import com.cspm.backened.Rules.SecurityScanController;
import com.cspm.backened.alerts.AlertController;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountRepository;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceController;
import com.cspm.backened.cloud.CloudResourceRepository;
import com.cspm.backened.cloud.GlobalCloudResourceController;
import com.cspm.backened.config.GlobalExceptionHandler;
import com.cspm.backened.dashboard.DashboardController;
import com.cspm.backened.dashboard.DashboardResponse;
import com.cspm.backened.exception.CreateExceptionRequest;
import com.cspm.backened.exception.ExceptionController;
import com.cspm.backened.exception.ExceptionRequestController;
import com.cspm.backened.exception.ExceptionRequestDto;
import com.cspm.backened.graph.GraphController;
import com.cspm.backened.policies.PolicyController;
import com.cspm.backened.protection.ProtectionController;
import com.cspm.backened.remediation.RemediationController;
import com.cspm.backened.remediation.RemediationService;
import com.cspm.backened.reports.ReportController;
import com.cspm.backened.risk.RiskCenterController;
import com.cspm.backened.scan.ScanHistory;
import com.cspm.backened.scan.ScanHistoryRepository;
import com.cspm.backened.search.SearchController;
import com.cspm.backened.trends.TrendController;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
public class AccountIsolationTest {

    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private CloudAccountRepository cloudAccountRepository;
    @Autowired private CloudResourceRepository cloudResourceRepository;
    @Autowired private FindingRepository findingRepository;
    @Autowired private ScanHistoryRepository scanHistoryRepository;

    @Autowired private DashboardController dashboardController;
    @Autowired private GlobalCloudResourceController globalCloudResourceController;
    @Autowired private CloudResourceController cloudResourceController;
    @Autowired private GlobalFindingController globalFindingController;
    @Autowired private RiskCenterController riskCenterController;
    @Autowired private PolicyController policyController;
    @Autowired private RemediationController remediationController;
    @Autowired private SecurityScanController securityScanController;
    @Autowired private ReportController reportController;
    @Autowired private TrendController trendController;
    @Autowired private GraphController graphController;
    @Autowired private ProtectionController protectionController;
    @Autowired private AlertController alertController;
    @Autowired private SearchController searchController;
    @Autowired private ExceptionController exceptionController;
    @Autowired private ExceptionRequestController exceptionRequestController;
    @Autowired private GlobalExceptionHandler globalExceptionHandler;

    private Authentication auth(String email) {
        return new UsernamePasswordAuthenticationToken(email, null, List.of());
    }

    private user createUser(String email, String name) {
        user u = new user();
        u.setEmail(email);
        u.setName(name);
        u.setPassword(passwordEncoder.encode("StrongPass123!"));
        u.setRole("USER");
        return userRepository.save(u);
    }

    private CloudAccount createAccount(user owner, String name, String identifier, String status, LocalDateTime validatedAt) {
        CloudAccount acc = new CloudAccount();
        acc.setAccountName(name);
        acc.setProvider("AWS");
        acc.setAccountIdentifier(identifier);
        acc.setRegion("us-east-1");
        acc.setStatus(status);
        acc.setLastValidatedAt(validatedAt);
        acc.setOwner(owner);
        return cloudAccountRepository.save(acc);
    }

    private CloudResource createResource(CloudAccount acc, String resourceId, String resourceType, String resourceName, String status, String config) {
        CloudResource res = new CloudResource();
        res.setCloudAccount(acc);
        res.setResourceId(resourceId);
        res.setResourceType(resourceType);
        res.setResourceName(resourceName);
        res.setRegion("us-east-1");
        res.setStatus(status);
        res.setConfiguration(config);
        return cloudResourceRepository.save(res);
    }

    private Finding createFinding(CloudResource res, String ruleId, String title, String severity, String status) {
        Finding f = new Finding();
        f.setCloudResource(res);
        f.setRuleId(ruleId);
        f.setTitle(title);
        f.setDescription("Evidence-backed finding for " + res.getResourceName());
        f.setSeverity(severity);
        f.setStatus(status);
        f.setEvidence("{\"resource\":\"" + res.getResourceId() + "\"}");
        f.setRemediation("Fix " + ruleId);
        f.setFirstSeen(LocalDateTime.now().minusHours(2));
        f.setLastSeen(LocalDateTime.now().minusMinutes(5));
        return findingRepository.save(f);
    }

    private ScanHistory createScan(CloudAccount acc, int resourcesScanned, int findingsCount, String scope, LocalDateTime scannedAt) {
        ScanHistory sh = new ScanHistory();
        sh.setCloudAccount(acc);
        sh.setStatus("COMPLETED");
        sh.setResourcesScanned(resourcesScanned);
        sh.setFindingsCount(findingsCount);
        sh.setScanScope(scope);
        sh.setScannedAt(scannedAt);
        sh.setCompletedAt(scannedAt.plusSeconds(3));
        return scanHistoryRepository.save(sh);
    }

    @Test
    @Transactional
    @DisplayName("Scenarios A, B, C & D: Strict AWS Account Data Isolation & IDOR Rejection")
    @SuppressWarnings("unchecked")
    void testAccountSwitchingAndIsolationAcrossAllEndpoints() {
        long ts = System.currentTimeMillis();
        user owner = createUser("iso_owner_" + ts + "@test.local", "Owner User");
        user attacker = createUser("iso_attacker_" + ts + "@test.local", "Attacker User");

        // Scenario A: Account A (older validation, with 1 critical S3 finding, later marked DISCONNECTED)
        CloudAccount accA = createAccount(owner, "Account-Alpha", "111122223333", "DISCONNECTED", LocalDateTime.now().minusDays(1));
        CloudResource resA = createResource(accA, "arn:aws:s3:::alpha-bucket-" + ts, "AWS::S3::Bucket", "alpha-bucket-" + ts, "AT_RISK", "{\"public\":true}");
        Finding findA = createFinding(resA, "CSPM-S3-001", "Alpha Bucket Public Exposure", "CRITICAL", "OPEN");
        ScanHistory scanA = createScan(accA, 1, 1, "us-east-1 (alpha)", LocalDateTime.now().minusHours(12));

        // Scenario B: Account B (currently CONNECTED and newer, with 1 medium EC2 finding + 1 secure resource)
        CloudAccount accB = createAccount(owner, "Account-Beta", "444455556666", "CONNECTED", LocalDateTime.now());
        CloudResource resB1 = createResource(accB, "sg-beta-" + ts, "AWS::EC2::SecurityGroup", "beta-sg-" + ts, "AT_RISK", "{\"ingress\":\"0.0.0.0/0:22\"}");
        CloudResource resB2 = createResource(accB, "i-beta-" + ts, "AWS::EC2::Instance", "beta-vm-" + ts, "SECURE", "{\"state\":\"running\"}");
        Finding findB = createFinding(resB1, "CSPM-EC2-001", "Beta SSH Port Open", "HIGH", "OPEN");
        ScanHistory scanB = createScan(accB, 2, 1, "us-west-2 (beta)", LocalDateTime.now().minusMinutes(10));

        Authentication ownerAuth = auth(owner.getEmail());
        Authentication attackerAuth = auth(attacker.getEmail());

        // ------------------------------------------------------------------
        // SCENARIO A (explicit accountId = accA, even though DISCONNECTED)
        // ------------------------------------------------------------------
        DashboardResponse dashA = dashboardController.getDashboard(accA.getId(), ownerAuth).getBody();
        assertNotNull(dashA);
        assertEquals(1, dashA.getTotalResources());
        assertEquals(1, dashA.getCriticalFindings());
        assertEquals(0, dashA.getHighFindings());

        List<CloudResourceController.CloudResourceResponse> assetsA = globalCloudResourceController.getAllResources(accA.getId(), ownerAuth).getBody();
        assertNotNull(assetsA);
        assertEquals(1, assetsA.size());
        assertEquals(resA.getResourceName(), assetsA.get(0).getResourceName());

        List<GlobalFindingController.FindingDto> findingsA = globalFindingController.getAllFindings(accA.getId(), ownerAuth).getBody();
        assertNotNull(findingsA);
        assertEquals(1, findingsA.size());
        assertEquals(findA.getTitle(), findingsA.get(0).title());
        assertEquals("Account-Alpha", findingsA.get(0).accountName());

        // ------------------------------------------------------------------
        // SCENARIO B (switch to Account B both via explicit accB.id and default null)
        // Account A (including its DISCONNECTED historical rows) MUST NOT leak!
        // ------------------------------------------------------------------
        for (Long targetB : new Long[]{accB.getId(), null}) {
            DashboardResponse dashB = dashboardController.getDashboard(targetB, ownerAuth).getBody();
            assertNotNull(dashB);
            assertEquals(2, dashB.getTotalResources(), "Account B must show only its 2 resources");
            assertEquals(0, dashB.getCriticalFindings(), "Account A critical finding must not leak into Account B");
            assertEquals(1, dashB.getHighFindings());

            List<CloudResourceController.CloudResourceResponse> assetsB = globalCloudResourceController.getAllResources(targetB, ownerAuth).getBody();
            assertNotNull(assetsB);
            assertEquals(2, assetsB.size());
            assertTrue(assetsB.stream().noneMatch(r -> r.getResourceName().contains("alpha-bucket")));

            List<GlobalFindingController.FindingDto> findingsB = globalFindingController.getAllFindings(targetB, ownerAuth).getBody();
            assertNotNull(findingsB);
            assertEquals(1, findingsB.size());
            assertEquals(findB.getTitle(), findingsB.get(0).title());
            assertTrue(findingsB.stream().noneMatch(f -> f.title().contains("Alpha")));

            RiskCenterController.RiskCenterResponseDto riskB = riskCenterController.getRiskOverview(targetB, ownerAuth).getBody();
            assertNotNull(riskB);
            assertEquals(2, riskB.totalResources());
            assertEquals(0, riskB.criticalFindingsCount());
            assertEquals(1, riskB.highFindingsCount());
            assertTrue(riskB.highRiskAssets().stream().noneMatch(a -> a.resourceName().contains("alpha")));

            PolicyController.PoliciesOverviewResponseDto policiesB = policyController.getPolicies(targetB, ownerAuth).getBody();
            assertNotNull(policiesB);
            // Only CSPM-EC2-001 violates in Account B; CSPM-S3-001 (from Account A) must pass/not be counted!
            assertTrue(policiesB.policies().get(0).rules().stream()
                    .filter(r -> "CSPM-S3-001".equals(r.ruleId()))
                    .allMatch(PolicyController.PolicyRuleStatusDto::passing));

            List<RemediationService.RemediationTaskDto> remB = remediationController.getTasks(targetB, ownerAuth).getBody();
            assertNotNull(remB);
            assertEquals(1, remB.size());
            assertEquals(findB.getId(), remB.get(0).findingId());

            List<SecurityScanController.ScanHistoryDto> histB = securityScanController.getHistory(targetB, ownerAuth).getBody();
            assertNotNull(histB);
            assertEquals(1, histB.size());
            assertEquals(scanB.getId(), histB.get(0).id());

            Map<String, Object> reportsB = (Map<String, Object>) reportController.getReports(targetB, ownerAuth).getBody();
            assertNotNull(reportsB);
            List<ReportController.ReportSummaryDto> rptListB = (List<ReportController.ReportSummaryDto>) reportsB.get("reports");
            assertTrue(rptListB.stream().allMatch(r -> "Account-Beta".equals(r.environment())));

            List<TrendController.TrendPointDto> trendsB = trendController.getTrends(targetB, ownerAuth).getBody();
            assertNotNull(trendsB);
            assertEquals(1, trendsB.size());

            Map<String, Object> graphB = (Map<String, Object>) graphController.getGraph(targetB, ownerAuth).getBody();
            assertNotNull(graphB);
            List<GraphController.GraphNodeDto> nodesB = (List<GraphController.GraphNodeDto>) graphB.get("nodes");
            assertTrue(nodesB.stream().anyMatch(n -> "Account-Beta".equals(n.label())));
            assertTrue(nodesB.stream().noneMatch(n -> n.label().contains("alpha") || "Account-Alpha".equals(n.label())));

            ProtectionController.ProtectionPayloadDto protB = (ProtectionController.ProtectionPayloadDto) protectionController.getProtection("storage", targetB, ownerAuth).getBody();
            assertNotNull(protB);
            assertTrue(protB.rows().isEmpty(), "Account B has no S3 storage violations; Account A bucket must not appear");

            List<AlertController.AlertDto> alertsB = alertController.getAlerts(targetB, ownerAuth).getBody();
            assertNotNull(alertsB);
            assertEquals(1, alertsB.size());
            assertEquals(findB.getTitle(), alertsB.get(0).title());

            List<SearchController.SearchResultDto> searchB = searchController.search("alpha", targetB, ownerAuth).getBody();
            assertNotNull(searchB);
            assertTrue(searchB.isEmpty(), "Searching Account B for Account A resource must return empty");
        }

        // ------------------------------------------------------------------
        // SCENARIO C: Switch back to Account A (historical data intact, zero Account B leakage)
        // ------------------------------------------------------------------
        List<SecurityScanController.ScanHistoryDto> histA = securityScanController.getHistory(accA.getId(), ownerAuth).getBody();
        assertNotNull(histA);
        assertEquals(1, histA.size());
        assertEquals(scanA.getId(), histA.get(0).id());

        List<AlertController.AlertDto> alertsA = alertController.getAlerts(accA.getId(), ownerAuth).getBody();
        assertNotNull(alertsA);
        assertEquals(1, alertsA.size());
        assertEquals(findA.getTitle(), alertsA.get(0).title());

        Map<String, Object> graphA = (Map<String, Object>) graphController.getGraph(accA.getId(), ownerAuth).getBody();
        List<GraphController.GraphNodeDto> nodesA = (List<GraphController.GraphNodeDto>) graphA.get("nodes");
        assertTrue(nodesA.stream().anyMatch(n -> "Account-Alpha".equals(n.label())));
        assertTrue(nodesA.stream().noneMatch(n -> n.label().contains("beta") || "Account-Beta".equals(n.label())));

        ProtectionController.ProtectionPayloadDto protNetA = (ProtectionController.ProtectionPayloadDto) protectionController.getProtection("network", accA.getId(), ownerAuth).getBody();
        assertNotNull(protNetA);
        assertTrue(protNetA.rows().isEmpty(), "Account A has no EC2 network violations; Account B SG must not appear");

        // ------------------------------------------------------------------
        // SCENARIO D: IDOR / BOLA rejection when attacker passes owner's accountId
        // ------------------------------------------------------------------
        RuntimeException exDash = assertThrows(RuntimeException.class, () ->
                dashboardController.getDashboard(accA.getId(), attackerAuth));
        assertEquals(HttpStatus.FORBIDDEN, globalExceptionHandler.handleRuntimeException(exDash).getStatusCode());

        assertThrows(RuntimeException.class, () -> globalCloudResourceController.getAllResources(accA.getId(), attackerAuth));
        assertThrows(RuntimeException.class, () -> cloudResourceController.getMyResources(accA.getId(), attackerAuth));
        assertThrows(RuntimeException.class, () -> globalFindingController.getAllFindings(accA.getId(), attackerAuth));
        assertThrows(RuntimeException.class, () -> riskCenterController.getRiskOverview(accA.getId(), attackerAuth));
        assertThrows(RuntimeException.class, () -> policyController.getPolicies(accA.getId(), attackerAuth));
        assertThrows(RuntimeException.class, () -> remediationController.getTasks(accA.getId(), attackerAuth));
        assertThrows(RuntimeException.class, () -> securityScanController.checkConnection(accA.getId(), null, null, attackerAuth));
        assertThrows(RuntimeException.class, () -> securityScanController.getHistory(accA.getId(), attackerAuth));
        assertThrows(RuntimeException.class, () -> reportController.getReports(accA.getId(), attackerAuth));
        assertThrows(RuntimeException.class, () -> trendController.getTrends(accA.getId(), attackerAuth));
        assertThrows(RuntimeException.class, () -> graphController.getGraph(accA.getId(), attackerAuth));
        assertThrows(RuntimeException.class, () -> protectionController.getProtection("storage", accA.getId(), attackerAuth));
        assertThrows(RuntimeException.class, () -> alertController.getAlerts(accA.getId(), attackerAuth));
        assertThrows(RuntimeException.class, () -> searchController.search("alpha", accA.getId(), attackerAuth));
        assertThrows(RuntimeException.class, () -> exceptionController.getMyAccountExceptions(accA.getId(), attackerAuth));

        // ------------------------------------------------------------------
        // EXCEPTION WORKFLOW + ACCOUNT ISOLATION + APPROVAL SUPPRESSION
        // ------------------------------------------------------------------
        CreateExceptionRequest reqA = new CreateExceptionRequest();
        reqA.setReason("Approved maintenance window for alpha bucket");
        reqA.setExpiresAt(LocalDateTime.now().plusDays(14));

        ResponseEntity<?> createdResp = exceptionRequestController.createRequest(findA.getId(), reqA, ownerAuth);
        assertEquals(HttpStatus.CREATED, createdResp.getStatusCode());
        ExceptionRequestDto createdDto = assertInstanceOf(ExceptionRequestDto.class, createdResp.getBody());
        assertEquals("PENDING", createdDto.status());
        assertEquals(accA.getId(), createdDto.finding().accountId());

        // Account B exceptions list must NOT include Account A's exception
        List<ExceptionRequestDto> exB = exceptionController.getMyAccountExceptions(accB.getId(), ownerAuth).getBody();
        assertNotNull(exB);
        assertTrue(exB.isEmpty(), "Account B exceptions must not contain Account A exception requests");

        // Account A exceptions list returns the exception cleanly (no lazy-proxy errors)
        List<ExceptionRequestDto> exA = exceptionController.getMyAccountExceptions(accA.getId(), ownerAuth).getBody();
        assertNotNull(exA);
        assertEquals(1, exA.size());
        assertEquals(createdDto.id(), exA.get(0).id());

        // Attacker cannot approve or view owner's exception request
        assertThrows(RuntimeException.class, () ->
                exceptionController.updateExceptionStatus(createdDto.id(), "APPROVED", attackerAuth));

        // Owner approves exception on their own account -> APPROVED & suppresses finding
        ExceptionRequestDto approvedDto = exceptionController
                .updateExceptionStatus(createdDto.id(), "APPROVED", ownerAuth)
                .getBody();
        assertNotNull(approvedDto);
        assertEquals("APPROVED", approvedDto.status());
        assertEquals("SUPPRESSED", approvedDto.finding().status());
    }
}
