package com.cspm.backened.Findings;

import com.cspm.backened.audit.AuditLogService;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountService;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Set;

@Service
public class FindingService {

    private static final Set<String> VALID_STATUSES =
            Set.of("OPEN", "IN_PROGRESS", "RESOLVED", "ACCEPTED_RISK", "SUPPRESSED", "ACCEPTED");

    private final FindingRepository findingRepository;
    private final CloudResourceRepository cloudResourceRepository;
    private final AuditLogService auditLogService;
    private final CloudAccountService cloudAccountService;

    public FindingService(
            FindingRepository findingRepository,
            CloudResourceRepository cloudResourceRepository,
            AuditLogService auditLogService,
            CloudAccountService cloudAccountService) {

        this.findingRepository = findingRepository;
        this.cloudResourceRepository = cloudResourceRepository;
        this.auditLogService = auditLogService;
        this.cloudAccountService = cloudAccountService;
    }

    public Finding createFinding(
            Long resourceId,
            String email,
            String ruleId,
            String title,
            String description,
            String severity,
            String status,
            String evidence,
            String remediation) {

        CloudResource cloudResource =
                cloudResourceRepository.findById(resourceId)
                        .orElseThrow(() ->
                                new RuntimeException("Resource not found"));

        verifyOwnership(cloudResource, email);

        String normalizedStatus = status.trim().toUpperCase();
        validateStatus(normalizedStatus);

        Finding finding = new Finding();
        finding.setCloudResource(cloudResource);
        finding.setRuleId(ruleId != null ? ruleId.trim() : "CUSTOM-RULE");
        finding.setTitle(title.trim());
        finding.setDescription(description.trim());
        finding.setSeverity(severity.trim().toUpperCase());
        finding.setStatus(normalizedStatus);
        finding.setEvidence(evidence != null ? evidence.trim() : "");
        finding.setRemediation(remediation != null ? remediation.trim() : "");
        finding.setFirstSeen(LocalDateTime.now());
        finding.setLastSeen(LocalDateTime.now());

        return findingRepository.save(finding);
    }

    // Overload for 7 parameters matching FindingController
    public Finding createFinding(
            Long resourceId,
            String email,
            String title,
            String description,
            String severity,
            String status,
            String ruleId) {
        return createFinding(resourceId, email, ruleId, title, description, severity, status, "", "");
    }

    public List<Finding> getMyFindings(Long resourceId, String email) {
        CloudResource cloudResource =
                cloudResourceRepository.findById(resourceId)
                        .orElseThrow(() ->
                                new RuntimeException("Resource not found"));

        verifyOwnership(cloudResource, email);
        return findingRepository.findByCloudResource(cloudResource);
    }

    public List<Finding> getFindings(Long resourceId, String email) {
        return getMyFindings(resourceId, email);
    }

    public Finding getFinding(Long resourceId, Long findingId, String email) {
        CloudResource cloudResource =
                cloudResourceRepository.findById(resourceId)
                        .orElseThrow(() ->
                                new RuntimeException("Resource not found"));

        verifyOwnership(cloudResource, email);

        return findingRepository
                .findByIdAndCloudResource(findingId, cloudResource)
                .orElseThrow(() ->
                        new RuntimeException("Finding not found"));
    }

    public Finding updateFindingStatus(
            Long resourceId,
            Long findingId,
            String email,
            String newStatus) {

        CloudResource cloudResource =
                cloudResourceRepository.findById(resourceId)
                        .orElseThrow(() ->
                                new RuntimeException("Resource not found"));

        verifyOwnership(cloudResource, email);

        Finding finding =
                findingRepository
                        .findByIdAndCloudResource(findingId, cloudResource)
                        .orElseThrow(() ->
                                new RuntimeException("Finding not found"));

        String normalizedStatus = newStatus.trim().toUpperCase();
        validateStatus(normalizedStatus);

        String oldStatus = finding.getStatus();
        finding.setStatus(normalizedStatus);
        finding.setLastSeen(LocalDateTime.now());

        Finding savedFinding = findingRepository.save(finding);

        try {
            auditLogService.log(
                    email,
                    "FINDING_STATUS_CHANGED",
                    String.format("Finding %d status changed from %s to %s",
                            finding.getId(), oldStatus, normalizedStatus),
                    "127.0.0.1"
            );
        } catch (Exception e) {
            // Ignore audit log error
        }

        return savedFinding;
    }

    public Finding updateStatus(Long resourceId, Long findingId, String email, String newStatus) {
        return updateFindingStatus(resourceId, findingId, email, newStatus);
    }

    public List<Finding> getAllFindingsForUser(String email) {
        return getFindingsForTargetAccount(email, null);
    }

    public List<Finding> getFindingsForTargetAccount(String email, Long accountId) {
        if (email == null || email.isBlank()) {
            return Collections.emptyList();
        }
        return cloudAccountService.resolveTargetAccount(email.trim(), accountId)
                .map(acc -> findingRepository.findAllWithResourceAndAccountByAccountId(acc.getId()))
                .orElseGet(Collections::emptyList);
    }

    public Finding getFindingById(Long findingId, String email) {
        Finding finding = findingRepository.findByIdWithResourceAndAccount(findingId)
                .orElseThrow(() -> new RuntimeException("Finding not found: " + findingId));

        verifyOwnership(finding.getCloudResource(), email);
        return finding;
    }

    public Finding updateStatusDirect(Long findingId, String email, String newStatus) {
        Finding finding = getFindingById(findingId, email);

        String normalizedStatus = newStatus.trim().toUpperCase();
        if ("ACCEPTED_RISK".equals(normalizedStatus)) {
            normalizedStatus = "ACCEPTED";
        }
        validateStatus(normalizedStatus);

        String oldStatus = finding.getStatus();
        finding.setStatus(normalizedStatus);
        finding.setLastSeen(LocalDateTime.now());

        Finding saved = findingRepository.save(finding);

        try {
            auditLogService.log(
                    email,
                    "FINDING_STATUS_CHANGED",
                    String.format("Finding %d (%s) status changed from %s to %s",
                            finding.getId(), finding.getRuleId(), oldStatus, normalizedStatus),
                    "127.0.0.1"
            );
        } catch (Exception e) {
            // Ignore
        }

        return saved;
    }

    private void verifyOwnership(
            CloudResource cloudResource,
            String email) {

        if (cloudResource == null) {
            throw new RuntimeException("Resource not found");
        }

        CloudAccount cloudAccount = cloudResource.getCloudAccount();

        if (cloudAccount == null
                || cloudAccount.getOwner() == null
                || cloudAccount.getOwner().getEmail() == null
                || !cloudAccount.getOwner().getEmail().equalsIgnoreCase(email)) {

            throw new RuntimeException("Access denied: You do not own this resource");
        }
    }

    private void validateStatus(String status) {
        if (!VALID_STATUSES.contains(status)) {
            throw new RuntimeException(
                    "Invalid finding status: " + status
                            + ". Valid statuses are: " + VALID_STATUSES
            );
        }
    }
}
