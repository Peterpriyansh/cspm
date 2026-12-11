package com.cspm.backened.aws;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import com.cspm.backened.cloud.CloudResource;

@RestController
@RequestMapping("/api/aws")
public class AwsResourceSyncController {

    private final AwsResourceSyncService awsResourceSyncService;

    public AwsResourceSyncController(
            AwsResourceSyncService awsResourceSyncService) {

        this.awsResourceSyncService =
                awsResourceSyncService;
    }

    @PostMapping("/sync/{cloudAccountId}")
    public ResponseEntity<List<CloudResource>> syncResources(
            @PathVariable Long cloudAccountId,
            Authentication authentication) {

        if (authentication == null
                || authentication.getName() == null) {

            throw new RuntimeException("Access denied");
        }

        List<CloudResource> resources =
                awsResourceSyncService.sync(
                        cloudAccountId,
                        authentication.getName()
                );

        return ResponseEntity.ok(resources);
    }
}