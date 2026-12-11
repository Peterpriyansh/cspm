package com.cspm.backened.scan;

import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/cloud/resources/{resourceId}/scan-history")
public class ScanHistoryController {

    private final CloudResourceRepository cloudResourceRepository;
    private final ScanHistoryRepository scanHistoryRepository;

    public ScanHistoryController(
            CloudResourceRepository cloudResourceRepository,
            ScanHistoryRepository scanHistoryRepository) {

        this.cloudResourceRepository = cloudResourceRepository;
        this.scanHistoryRepository = scanHistoryRepository;
    }

    @GetMapping
    public ResponseEntity<List<ScanHistory>> getScanHistory(
            @PathVariable Long resourceId,
            Authentication authentication) {

        CloudResource resource =
                cloudResourceRepository.findById(resourceId)
                        .orElseThrow(() ->
                                new RuntimeException("Resource not found"));

        // BOLA / IDOR protection
        if (resource.getCloudAccount() == null
                || resource.getCloudAccount().getOwner() == null
                || resource.getCloudAccount().getOwner().getEmail() == null
                || authentication == null
                || authentication.getName() == null
                || !resource.getCloudAccount()
                        .getOwner()
                        .getEmail()
                        .equalsIgnoreCase(authentication.getName())) {

            throw new RuntimeException("Access denied");
        }

        List<ScanHistory> history =
                scanHistoryRepository
                        .findByCloudResourceOrderByScannedAtDesc(resource);

        return ResponseEntity.ok(history);
    }
}