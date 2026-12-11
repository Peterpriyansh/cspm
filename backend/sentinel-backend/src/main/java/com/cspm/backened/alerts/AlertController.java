package com.cspm.backened.alerts;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountService;
import com.cspm.backened.scan.ScanHistory;
import com.cspm.backened.scan.ScanHistoryRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/alerts")
public class AlertController {

    private final FindingRepository findingRepository;
    private final ScanHistoryRepository scanHistoryRepository;
    private final CloudAccountService cloudAccountService;

    public AlertController(
            FindingRepository findingRepository,
            ScanHistoryRepository scanHistoryRepository,
            CloudAccountService cloudAccountService) {
        this.findingRepository = findingRepository;
        this.scanHistoryRepository = scanHistoryRepository;
        this.cloudAccountService = cloudAccountService;
    }

    public record AlertDto(
            String id,
            String title,
            String severity,
            String time,
            String to,
            String resource,
            String ruleId
    ) {}

    public ResponseEntity<List<AlertDto>> getAlerts(Authentication authentication) {
        return getAlerts(null, authentication);
    }

    @GetMapping
    public ResponseEntity<List<AlertDto>> getAlerts(
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = authentication.getName();
        Optional<CloudAccount> targetAccount = cloudAccountService.resolveTargetAccount(email, accountId);
        List<Finding> findings = targetAccount
                .map(acc -> findingRepository.findByCloudResource_CloudAccount_IdOrderByLastSeenDesc(acc.getId()))
                .orElseGet(Collections::emptyList);
        List<ScanHistory> history = targetAccount
                .map(acc -> scanHistoryRepository.findByCloudAccount_IdOrderByScannedAtDesc(acc.getId()))
                .orElseGet(Collections::emptyList);

        List<AlertDto> alerts = new ArrayList<>();

        // 1. Scan failure/partial errors
        for (ScanHistory h : history) {
            if ("PARTIAL_FAILURE".equalsIgnoreCase(h.getStatus()) && h.getErrorSummary() != null) {
                alerts.add(new AlertDto(
                        "SCAN-WARN-" + h.getId(),
                        "Scan Notice: " + (h.getErrorSummary().length() > 60 ? h.getErrorSummary().substring(0, 57) + "..." : h.getErrorSummary()),
                        "MEDIUM",
                        h.getScannedAt() != null ? h.getScannedAt().toLocalTime().toString().substring(0, 5) : "Recent",
                        "/scans",
                        "AWS Account",
                        "SCAN_PARTIAL"
                ));
                break; // Show most recent
            }
        }

        // 2. Open Critical and High findings
        for (Finding f : findings) {
            if (!"RESOLVED".equalsIgnoreCase(f.getStatus()) && !"SUPPRESSED".equalsIgnoreCase(f.getStatus())) {
                if ("CRITICAL".equalsIgnoreCase(f.getSeverity()) || "HIGH".equalsIgnoreCase(f.getSeverity())) {
                    String resName = f.getCloudResource() != null ? f.getCloudResource().getResourceName() : "Resource";
                    alerts.add(new AlertDto(
                            "ALT-" + f.getId(),
                            f.getTitle(),
                            f.getSeverity(),
                            f.getLastSeen() != null ? f.getLastSeen().toLocalDate().toString() : "Today",
                            "/findings/" + f.getId(),
                            resName,
                            f.getRuleId()
                    ));
                }
            }
        }

        return ResponseEntity.ok(alerts);
    }
}
