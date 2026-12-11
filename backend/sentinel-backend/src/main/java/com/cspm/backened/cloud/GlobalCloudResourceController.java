package com.cspm.backened.cloud;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/cloud/resources")
public class GlobalCloudResourceController {

    private final CloudResourceService cloudResourceService;

    public GlobalCloudResourceController(CloudResourceService cloudResourceService) {
        this.cloudResourceService = cloudResourceService;
    }

    public ResponseEntity<List<CloudResourceController.CloudResourceResponse>> getAllResources(Authentication authentication) {
        return getAllResources(null, authentication);
    }

    @GetMapping
    public ResponseEntity<List<CloudResourceController.CloudResourceResponse>> getAllResources(
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        List<CloudResourceController.CloudResourceResponse> resources = cloudResourceService
                .getResourcesForTargetAccount(authentication.getName(), accountId)
                .stream()
                .map(r -> new CloudResourceController.CloudResourceResponse(
                        r.getId(),
                        r.getResourceId(),
                        r.getResourceType(),
                        r.getResourceName(),
                        r.getRegion(),
                        r.getStatus(),
                        r.getConfiguration()
                ))
                .toList();

        return ResponseEntity.ok(resources);
    }
}
