package com.cspm.backened.remediation;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/remediation")
public class RemediationController {

    private final RemediationService remediationService;

    public RemediationController(RemediationService remediationService) {
        this.remediationService = remediationService;
    }

    public ResponseEntity<?> getRemediationPayload(Authentication authentication) {
        return getRemediationPayload(null, authentication);
    }

    @GetMapping
    public ResponseEntity<?> getRemediationPayload(
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        List<RemediationService.RemediationTaskDto> tasks = remediationService.getTasks(authentication.getName(), accountId);
        List<String> owners = List.of(authentication.getName(), "Security Team", "DevOps Admin");

        return ResponseEntity.ok(Map.of(
                "tasks", tasks,
                "owners", owners
        ));
    }

    public ResponseEntity<List<RemediationService.RemediationTaskDto>> getTasks(Authentication authentication) {
        return getTasks(null, authentication);
    }

    @GetMapping("/tasks")
    public ResponseEntity<List<RemediationService.RemediationTaskDto>> getTasks(
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        List<RemediationService.RemediationTaskDto> tasks = remediationService.getTasks(authentication.getName(), accountId);
        return ResponseEntity.ok(tasks);
    }

    @GetMapping("/preview/{findingId}")
    public ResponseEntity<?> getPreview(
            @PathVariable Long findingId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        try {
            RemediationService.RemediationPreviewDto preview = remediationService.getPreview(findingId, authentication.getName());
            return ResponseEntity.ok(preview);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/apply/{findingId}")
    public ResponseEntity<?> applyRemediation(
            @PathVariable Long findingId,
            @RequestBody(required = false) Map<String, Object> body,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        try {
            RemediationService.RemediationExecutionResultDto result = remediationService.applyRemediation(findingId, authentication.getName());
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }
}
