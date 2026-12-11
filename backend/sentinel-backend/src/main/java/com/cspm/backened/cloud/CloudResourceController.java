package com.cspm.backened.cloud;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/cloud/accounts/{accountId}/resources")
public class CloudResourceController {

    private final CloudResourceService cloudResourceService;

    public CloudResourceController(
            CloudResourceService cloudResourceService) {

        this.cloudResourceService = cloudResourceService;
    }

    @PostMapping
    public ResponseEntity<CloudResourceResponse> createResource(
            @PathVariable Long accountId,
            @Valid @RequestBody CreateCloudResourceRequest request,
            Authentication authentication) {

        CloudResource resource =
                cloudResourceService.createResource(
                        accountId,
                        authentication.getName(),
                        request.getResourceId(),
                        request.getResourceType(),
                        request.getResourceName(),
                        request.getRegion(),
                        request.getStatus(),
                        request.getConfiguration()
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(toResponse(resource));
    }

    @GetMapping
    public ResponseEntity<List<CloudResourceResponse>> getMyResources(
            @PathVariable Long accountId,
            Authentication authentication) {

        List<CloudResourceResponse> resources =
                cloudResourceService
                        .getMyResources(
                                accountId,
                                authentication.getName()
                        )
                        .stream()
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(resources);
    }

    @GetMapping("/{resourceId}")
    public ResponseEntity<CloudResourceResponse> getMyResource(
            @PathVariable Long accountId,
            @PathVariable Long resourceId,
            Authentication authentication) {

        CloudResource resource =
                cloudResourceService.getMyResource(
                        accountId,
                        resourceId,
                        authentication.getName()
                );

        return ResponseEntity.ok(toResponse(resource));
    }

    private CloudResourceResponse toResponse(
            CloudResource resource) {

        return new CloudResourceResponse(
                resource.getId(),
                resource.getResourceId(),
                resource.getResourceType(),
                resource.getResourceName(),
                resource.getRegion(),
                resource.getStatus(),
                resource.getConfiguration()
        );
    }

    public static class CloudResourceResponse {

        private Long id;
        private String resourceId;
        private String resourceType;
        private String resourceName;
        private String region;
        private String status;
        private String configuration;

        public CloudResourceResponse(
                Long id,
                String resourceId,
                String resourceType,
                String resourceName,
                String region,
                String status,
                String configuration) {

            this.id = id;
            this.resourceId = resourceId;
            this.resourceType = resourceType;
            this.resourceName = resourceName;
            this.region = region;
            this.status = status;
            this.configuration = configuration;
        }

        public Long getId() {
            return id;
        }

        public String getResourceId() {
            return resourceId;
        }

        public String getResourceType() {
            return resourceType;
        }

        public String getResourceName() {
            return resourceName;
        }

        public String getRegion() {
            return region;
        }

        public String getStatus() {
            return status;
        }

        public String getConfiguration() {
            return configuration;
        }
    }
}