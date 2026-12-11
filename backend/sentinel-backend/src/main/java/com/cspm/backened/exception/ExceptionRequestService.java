package com.cspm.backened.exception;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.audit.AuditLogService;
import com.cspm.backened.cloud.CloudAccountService;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;

@Service
public class ExceptionRequestService {

    private final ExceptionRequestRepository exceptionRequestRepository;
    private final FindingRepository findingRepository;
    private final UserRepository userRepository;
    private final AuditLogService auditLogService;
    private final CloudAccountService cloudAccountService;

    public ExceptionRequestService(
            ExceptionRequestRepository exceptionRequestRepository,
            FindingRepository findingRepository,
            UserRepository userRepository,
            AuditLogService auditLogService,
            CloudAccountService cloudAccountService) {

        this.exceptionRequestRepository = exceptionRequestRepository;
        this.findingRepository = findingRepository;
        this.userRepository = userRepository;
        this.auditLogService = auditLogService;
        this.cloudAccountService = cloudAccountService;
    }

    public List<ExceptionRequest> getAllRequests(String adminEmail) {
        user admin = userRepository.findByEmail(adminEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));

        verifyAdmin(admin);

        return exceptionRequestRepository.findAllWithDetailsOrderByRequestedAtDesc();
    }

    public List<ExceptionRequestDto> getAllRequestDtos(String adminEmail, Long accountId) {
        user admin = userRepository.findByEmail(adminEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));
        verifyAdmin(admin);

        List<ExceptionRequest> list = (accountId != null)
                ? exceptionRequestRepository.findAllWithDetailsByAccountId(accountId)
                : exceptionRequestRepository.findAllWithDetailsOrderByRequestedAtDesc();
        return list.stream().map(ExceptionRequestDto::from).toList();
    }

    public List<ExceptionRequestDto> getExceptionsForUserAccount(String email, Long accountId) {
        if (email == null || email.isBlank()) {
            return Collections.emptyList();
        }
        return cloudAccountService.resolveTargetAccount(email, accountId)
                .map(acc -> exceptionRequestRepository.findAllWithDetailsByAccountId(acc.getId()))
                .orElseGet(Collections::emptyList)
                .stream()
                .map(ExceptionRequestDto::from)
                .toList();
    }

    public List<ExceptionRequestDto> getRequestsForFinding(Long findingId, String email) {
        Finding finding = findingRepository.findByIdWithResourceAndAccount(findingId)
                .orElseThrow(() -> new RuntimeException("Finding not found"));

        verifyFindingOwnership(finding, email);

        return exceptionRequestRepository.findAllWithDetailsByFindingIdAndOwnerEmail(findingId, email)
                .stream()
                .map(ExceptionRequestDto::from)
                .toList();
    }

    @Transactional
    public ExceptionRequest createRequest(
            Long findingId,
            String email,
            String reason,
            LocalDateTime expiresAt) {

        user requestedBy = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        Finding finding = findingRepository.findByIdWithResourceAndAccount(findingId)
                .orElseThrow(() -> new RuntimeException("Finding not found"));

        // BOLA / IDOR protection
        verifyFindingOwnership(finding, email);

        // Do not create exceptions for resolved findings
        if ("RESOLVED".equalsIgnoreCase(finding.getStatus())) {
            throw new RuntimeException("Cannot create exception for a resolved finding");
        }

        if (reason == null || reason.trim().isEmpty()) {
            throw new RuntimeException("Exception reason is required");
        }

        if (expiresAt != null && !expiresAt.isAfter(LocalDateTime.now())) {
            throw new RuntimeException("Expiration date must be in the future");
        }

        ExceptionRequest request = new ExceptionRequest();
        request.setReason(reason.trim());
        request.setStatus("PENDING");
        request.setRequestedAt(LocalDateTime.now());
        request.setExpiresAt(expiresAt);
        request.setFinding(finding);
        request.setRequestedBy(requestedBy);

        ExceptionRequest savedRequest = exceptionRequestRepository.save(request);

        try {
            auditLogService.log(
                    email,
                    "EXCEPTION_REQUEST_CREATED",
                    "Exception request " + savedRequest.getId() + " created for finding " + finding.getId(),
                    "127.0.0.1"
            );
        } catch (Exception ignored) {
            // Ignore audit log error
        }

        return savedRequest;
    }

    @Transactional
    public ExceptionRequestDto createRequestDto(
            Long findingId,
            String email,
            String reason,
            LocalDateTime expiresAt) {
        ExceptionRequest saved = createRequest(findingId, email, reason, expiresAt);
        return exceptionRequestRepository.findByIdWithDetails(saved.getId())
                .map(ExceptionRequestDto::from)
                .orElseGet(() -> ExceptionRequestDto.from(saved));
    }

    public List<ExceptionRequest> getMyRequests(String email) {
        user currentUser = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        return exceptionRequestRepository.findByRequestedBy(currentUser);
    }

    @Transactional
    public ExceptionRequest updateStatus(
            Long exceptionId,
            String actorEmail,
            String newStatus) {

        user actor = userRepository.findByEmail(actorEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));

        ExceptionRequest request = exceptionRequestRepository.findByIdWithDetails(exceptionId)
                .orElseThrow(() -> new RuntimeException("Exception request not found"));

        boolean isAdmin = actor.getRole() != null && "ADMIN".equalsIgnoreCase(actor.getRole());
        boolean isFindingOwner = isOwnerOfFinding(request.getFinding(), actorEmail);

        if (!isAdmin && !isFindingOwner) {
            throw new RuntimeException("Access denied: You do not own this finding or cloud account");
        }

        if (newStatus == null) {
            throw new RuntimeException("Exception status is required");
        }

        String normalizedStatus = newStatus.trim().toUpperCase();

        if (!normalizedStatus.equals("APPROVED") && !normalizedStatus.equals("REJECTED")) {
            throw new RuntimeException("Invalid exception status");
        }

        if (!"PENDING".equalsIgnoreCase(request.getStatus())) {
            throw new RuntimeException("Only PENDING requests can be approved or rejected");
        }

        if ("APPROVED".equals(normalizedStatus)
                && request.getFinding() != null
                && "RESOLVED".equalsIgnoreCase(request.getFinding().getStatus())) {
            throw new RuntimeException("Cannot approve exception for a resolved finding");
        }

        request.setStatus(normalizedStatus);
        ExceptionRequest savedRequest = exceptionRequestRepository.save(request);

        // When an exception is approved, suppress the finding so dashboard/risk posture reflects the exception
        if ("APPROVED".equals(normalizedStatus) && request.getFinding() != null) {
            Finding finding = request.getFinding();
            finding.setStatus("SUPPRESSED");
            finding.setLastSeen(LocalDateTime.now());
            findingRepository.save(finding);
        }

        String action = "APPROVED".equals(normalizedStatus)
                ? "EXCEPTION_APPROVED"
                : "EXCEPTION_REJECTED";

        String description = "Exception request " + savedRequest.getId()
                + " for finding " + (request.getFinding() != null ? request.getFinding().getId() : "UNKNOWN")
                + " was " + normalizedStatus.toLowerCase();

        try {
            auditLogService.log(actorEmail, action, description, "127.0.0.1");
        } catch (Exception ignored) {
            // Ignore audit log error
        }

        return savedRequest;
    }

    @Transactional
    public ExceptionRequestDto updateStatusDto(Long exceptionId, String actorEmail, String newStatus) {
        ExceptionRequest saved = updateStatus(exceptionId, actorEmail, newStatus);
        return exceptionRequestRepository.findByIdWithDetails(saved.getId())
                .map(ExceptionRequestDto::from)
                .orElseGet(() -> ExceptionRequestDto.from(saved));
    }

    private void verifyFindingOwnership(Finding finding, String email) {
        if (!isOwnerOfFinding(finding, email)) {
            throw new RuntimeException("Access denied");
        }
    }

    private boolean isOwnerOfFinding(Finding finding, String email) {
        return finding != null
                && finding.getCloudResource() != null
                && finding.getCloudResource().getCloudAccount() != null
                && finding.getCloudResource().getCloudAccount().getOwner() != null
                && finding.getCloudResource().getCloudAccount().getOwner().getEmail() != null
                && email != null
                && finding.getCloudResource().getCloudAccount().getOwner().getEmail().equalsIgnoreCase(email);
    }

    private void verifyAdmin(user currentUser) {
        if (currentUser == null
                || currentUser.getRole() == null
                || !"ADMIN".equalsIgnoreCase(currentUser.getRole())) {
            throw new RuntimeException("Admin access required");
        }
    }
}
