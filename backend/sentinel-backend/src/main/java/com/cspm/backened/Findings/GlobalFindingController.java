package com.cspm.backened.Findings;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/findings")
public class GlobalFindingController {

    private final FindingService findingService;

    public GlobalFindingController(FindingService findingService) {
        this.findingService = findingService;
    }

    public record FindingDto(
            Long id,
            String title,
            String description,
            String severity,
            String status,
            String ruleId,
            String resourceName,
            String resourceType,
            String resourceId,
            String region,
            String accountName,
            String evidence,
            String remediation,
            LocalDateTime firstSeen,
            LocalDateTime lastSeen
    ) {
        public static FindingDto from(Finding f) {
            String resName = f.getCloudResource() != null ? f.getCloudResource().getResourceName() : "Unknown";
            String resType = f.getCloudResource() != null ? f.getCloudResource().getResourceType() : "Unknown";
            String resId = f.getCloudResource() != null ? f.getCloudResource().getResourceId() : "Unknown";
            String region = f.getCloudResource() != null ? f.getCloudResource().getRegion() : "global";
            String accName = (f.getCloudResource() != null && f.getCloudResource().getCloudAccount() != null)
                    ? f.getCloudResource().getCloudAccount().getAccountName()
                    : "AWS";

            return new FindingDto(
                    f.getId(),
                    f.getTitle(),
                    f.getDescription(),
                    f.getSeverity(),
                    f.getStatus(),
                    f.getRuleId(),
                    resName,
                    resType,
                    resId,
                    region,
                    accName,
                    f.getEvidence(),
                    f.getRemediation(),
                    f.getFirstSeen(),
                    f.getLastSeen()
            );
        }
    }

    public ResponseEntity<List<FindingDto>> getAllFindings(Authentication authentication) {
        return getAllFindings(null, authentication);
    }

    @GetMapping
    public ResponseEntity<List<FindingDto>> getAllFindings(
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        List<Finding> findings = findingService.getFindingsForTargetAccount(authentication.getName(), accountId);
        List<FindingDto> dtos = findings.stream().map(FindingDto::from).toList();
        return ResponseEntity.ok(dtos);
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getFindingById(@PathVariable Long id, Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            Finding finding = findingService.getFindingById(id, authentication.getName());
            return ResponseEntity.ok(FindingDto.from(finding));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<?> patchStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        String status = body.get("status");
        if (status == null || status.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Status is required"));
        }
        try {
            Finding updated = findingService.updateStatusDirect(id, authentication.getName(), status);
            return ResponseEntity.ok(FindingDto.from(updated));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<?> putStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        return patchStatus(id, body, authentication);
    }
}
