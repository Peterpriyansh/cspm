package com.cspm.backened.Findings;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/cloud/resources/{resourceId}/findings")
public class FindingController {

    private final FindingService findingService;

    public FindingController(FindingService findingService) {
        this.findingService = findingService;
    }

    @PostMapping
    public ResponseEntity<Finding> createFinding(
            @PathVariable Long resourceId,
            @RequestBody CreateFindingRequest request,
            Authentication authentication) {

        Finding finding = findingService.createFinding(
                resourceId,
                authentication.getName(),
                request.getTitle(),
                request.getDescription(),
                request.getSeverity(),
                request.getStatus(),
                request.getRuleId()
        );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(finding);
    }

    @GetMapping
    public ResponseEntity<List<Finding>> getFindings(
            @PathVariable Long resourceId,
            Authentication authentication) {

        List<Finding> findings =
                findingService.getFindings(
                        resourceId,
                        authentication.getName()
                );

        return ResponseEntity.ok(findings);
    }

    @GetMapping("/{findingId}")
    public ResponseEntity<Finding> getFinding(
            @PathVariable Long resourceId,
            @PathVariable Long findingId,
            Authentication authentication) {

        Finding finding =
                findingService.getFinding(
                        resourceId,
                        findingId,
                        authentication.getName()
                );

        return ResponseEntity.ok(finding);
    }

    @PutMapping("/{findingId}/status")
    public ResponseEntity<Finding> updateStatus(
            @PathVariable Long resourceId,
            @PathVariable Long findingId,
            @Valid @RequestBody UpdateFindingStatusRequest request,
            Authentication authentication) {

        Finding finding =
                findingService.updateStatus(
                        resourceId,
                        findingId,
                        authentication.getName(),
                        request.getStatus()
                );

        return ResponseEntity.ok(finding);
    }
}