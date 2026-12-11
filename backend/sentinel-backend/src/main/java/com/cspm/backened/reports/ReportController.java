package com.cspm.backened.reports;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountRepository;
import com.cspm.backened.cloud.CloudAccountService;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;
import com.cspm.backened.scan.ScanHistory;
import com.cspm.backened.scan.ScanHistoryRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final CloudAccountRepository cloudAccountRepository;
    private final CloudResourceRepository cloudResourceRepository;
    private final FindingRepository findingRepository;
    private final ScanHistoryRepository scanHistoryRepository;
    private final CloudAccountService cloudAccountService;

    public ReportController(
            CloudAccountRepository cloudAccountRepository,
            CloudResourceRepository cloudResourceRepository,
            FindingRepository findingRepository,
            ScanHistoryRepository scanHistoryRepository,
            CloudAccountService cloudAccountService) {
        this.cloudAccountRepository = cloudAccountRepository;
        this.cloudResourceRepository = cloudResourceRepository;
        this.findingRepository = findingRepository;
        this.scanHistoryRepository = scanHistoryRepository;
        this.cloudAccountService = cloudAccountService;
    }

    public record ReportSummaryDto(
            String id,
            String name,
            String type,
            String date,
            String environment,
            int score,
            String status,
            Map<String, Object> details
    ) {}

    public ResponseEntity<?> getReports(Authentication authentication) {
        return getReports(null, authentication);
    }

    @GetMapping
    public ResponseEntity<?> getReports(
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = authentication.getName();
        Optional<CloudAccount> targetAccount = cloudAccountService.resolveTargetAccount(email, accountId);
        List<CloudAccount> accounts = targetAccount.map(List::of).orElseGet(Collections::emptyList);
        List<CloudResource> resources = targetAccount
                .map(cloudResourceRepository::findByCloudAccount)
                .orElseGet(Collections::emptyList);
        List<Finding> findings = targetAccount
                .map(acc -> findingRepository.findByCloudResource_CloudAccount_IdOrderByLastSeenDesc(acc.getId()))
                .orElseGet(Collections::emptyList);
        List<ScanHistory> history = targetAccount
                .map(acc -> scanHistoryRepository.findByCloudAccount_IdOrderByScannedAtDesc(acc.getId()))
                .orElseGet(Collections::emptyList);

        long critical = findings.stream().filter(f -> "CRITICAL".equalsIgnoreCase(f.getSeverity()) && !"RESOLVED".equalsIgnoreCase(f.getStatus())).count();
        long high = findings.stream().filter(f -> "HIGH".equalsIgnoreCase(f.getSeverity()) && !"RESOLVED".equalsIgnoreCase(f.getStatus())).count();
        long medium = findings.stream().filter(f -> "MEDIUM".equalsIgnoreCase(f.getSeverity()) && !"RESOLVED".equalsIgnoreCase(f.getStatus())).count();
        long low = findings.stream().filter(f -> "LOW".equalsIgnoreCase(f.getSeverity()) && !"RESOLVED".equalsIgnoreCase(f.getStatus())).count();

        int score = 100;
        if (!resources.isEmpty()) {
            long deductions = (critical * 25) + (high * 15) + (medium * 5) + (low * 2);
            score = (int) Math.max(0, 100 - deductions);
        }

        String accName = !accounts.isEmpty() ? accounts.get(0).getAccountName() : "AWS Default";
        String dateStr = LocalDate.now().toString();

        List<ReportSummaryDto> reportList = new ArrayList<>();

        if (!history.isEmpty()) {
            Map<String, Object> postureDetails = new HashMap<>();
            postureDetails.put("totalResources", resources.size());
            postureDetails.put("totalFindings", findings.size());
            postureDetails.put("criticalFindings", critical);
            postureDetails.put("highFindings", high);
            postureDetails.put("mediumFindings", medium);
            postureDetails.put("lowFindings", low);
            postureDetails.put("lastScanTime", history.get(0).getScannedAt().toString());

            reportList.add(new ReportSummaryDto(
                    "RPT-101",
                    "AWS Security Posture Summary",
                    "Security Posture",
                    dateStr,
                    accName,
                    score,
                    "READY",
                    postureDetails
            ));

            Map<String, Object> cisDetails = new HashMap<>();
            cisDetails.put("benchmark", "CIS AWS Foundations Benchmark v3.0.0");
            cisDetails.put("checkedRules", List.of("CSPM-IAM-001 (MFA)", "CSPM-S3-001 (Public Access Block)", "CSPM-EC2-001 (SSH Port 22)", "CSPM-CT-001 (CloudTrail)"));
            cisDetails.put("complianceScore", score);

            reportList.add(new ReportSummaryDto(
                    "RPT-102",
                    "CIS AWS Foundations Benchmark Check",
                    "Compliance",
                    dateStr,
                    accName,
                    score,
                    "READY",
                    cisDetails
            ));
        }

        List<String> types = List.of("Security Posture", "Compliance", "Executive Summary", "Asset Inventory");

        return ResponseEntity.ok(Map.of(
                "reports", reportList,
                "types", types
        ));
    }

    public ResponseEntity<?> generateReport(
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        return generateReport(null, body, authentication);
    }

    @PostMapping("/generate")
    public ResponseEntity<?> generateReport(
            @RequestParam(required = false) Long accountId,
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String type = body.getOrDefault("type", "Security Posture");
        String email = authentication.getName();
        Optional<CloudAccount> targetAccount = cloudAccountService.resolveTargetAccount(email, accountId);
        List<CloudResource> resources = targetAccount
                .map(cloudResourceRepository::findByCloudAccount)
                .orElseGet(Collections::emptyList);
        List<Finding> findings = targetAccount
                .map(acc -> findingRepository.findByCloudResource_CloudAccount_IdOrderByLastSeenDesc(acc.getId()))
                .orElseGet(Collections::emptyList);

        long critical = findings.stream().filter(f -> "CRITICAL".equalsIgnoreCase(f.getSeverity()) && !"RESOLVED".equalsIgnoreCase(f.getStatus())).count();
        long high = findings.stream().filter(f -> "HIGH".equalsIgnoreCase(f.getSeverity()) && !"RESOLVED".equalsIgnoreCase(f.getStatus())).count();
        int score = resources.isEmpty() ? 100 : (int) Math.max(0, 100 - (critical * 25 + high * 15));

        String accName = targetAccount.map(CloudAccount::getAccountName).orElse("AWS Default");
        String id = "RPT-" + (1000 + (int)(Math.random() * 9000));
        ReportSummaryDto generated = new ReportSummaryDto(
                id,
                type + " Report",
                type,
                LocalDate.now().toString(),
                accName,
                score,
                "READY",
                Map.of("resourcesScanned", resources.size(), "findings", findings.size(), "generatedAt", LocalDateTime.now().toString())
        );

        return ResponseEntity.ok(generated);
    }
}
