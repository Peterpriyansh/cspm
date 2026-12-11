package com.cspm.backened.Rules;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.audit.AuditLogService;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;
import com.cspm.backened.scan.ScanHistory;
import com.cspm.backened.scan.ScanHistoryRepository;

import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class SecurityScanService {

    private final CloudResourceRepository cloudResourceRepository;
    private final FindingRepository findingRepository;
    private final ScanHistoryRepository scanHistoryRepository;
    private final List<SecurityRuleEvaluator> evaluators;
    private final AuditLogService auditLogService;

    public SecurityScanService(
            CloudResourceRepository cloudResourceRepository,
            FindingRepository findingRepository,
            ScanHistoryRepository scanHistoryRepository,
            List<SecurityRuleEvaluator> evaluators,
            AuditLogService auditLogService) {

        this.cloudResourceRepository = cloudResourceRepository;
        this.findingRepository = findingRepository;
        this.scanHistoryRepository = scanHistoryRepository;
        this.evaluators = evaluators;
        this.auditLogService = auditLogService;
    }

    public List<Finding> scanResource(
            Long resourceId,
            String email) {

        CloudResource resource =
                cloudResourceRepository.findById(resourceId)
                        .orElseThrow(() ->
                                new RuntimeException("Resource not found"));

        // BOLA / IDOR protection
        if (resource.getCloudAccount() == null
                || resource.getCloudAccount().getOwner() == null
                || resource.getCloudAccount()
                        .getOwner()
                        .getEmail() == null
                || email == null
                || !resource.getCloudAccount()
                        .getOwner()
                        .getEmail()
                        .equalsIgnoreCase(email)) {

            throw new RuntimeException("Access denied");
        }

        List<Finding> findings = new ArrayList<>();

        for (SecurityRuleEvaluator evaluator : evaluators) {

            if (!evaluator.evaluate(resource)) {
                continue;
            }

            String ruleId = evaluator.getRuleId();

            if (ruleId == null || ruleId.isBlank()) {
                continue;
            }

            ruleId = ruleId.trim().toUpperCase();

            // Prevent duplicate OPEN findings
            boolean alreadyExists =
                    findingRepository
                            .existsByCloudResourceAndRuleIdAndStatus(
                                    resource,
                                    ruleId,
                                    "OPEN"
                            );

            if (alreadyExists) {
                continue;
            }

            Finding finding = new Finding();

            finding.setTitle(
                    "Security rule violation: " + ruleId
            );

            finding.setDescription(
                    "Cloud resource violates security rule " + ruleId
            );

            finding.setSeverity("HIGH");
            finding.setStatus("OPEN");
            finding.setRuleId(ruleId);
            finding.setCloudResource(resource);

            findings.add(
                    findingRepository.save(finding)
            );
        }

        // Save scan history
        ScanHistory history = new ScanHistory();

        history.setStatus("SUCCESS");
        history.setFindingsCount(findings.size());
        history.setScannedAt(LocalDateTime.now());
        history.setCloudResource(resource);

        scanHistoryRepository.save(history);

        // Save audit log
        auditLogService.log(
                email,
                "SECURITY_SCAN",
                "Security scan executed on resource "
                        + resource.getResourceId(),
                "UNKNOWN"
        );

        return findings;
    }
}