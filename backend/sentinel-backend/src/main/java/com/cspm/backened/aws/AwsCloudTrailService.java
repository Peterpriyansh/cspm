package com.cspm.backened.aws;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.cloudtrail.CloudTrailClient;
import software.amazon.awssdk.services.cloudtrail.model.*;

import java.util.ArrayList;
import java.util.List;

@Service
public class AwsCloudTrailService {

    private final AwsClientProvider awsClientProvider;

    public AwsCloudTrailService() {
        this.awsClientProvider = new AwsClientProvider();
    }

    @Autowired
    public AwsCloudTrailService(AwsClientProvider awsClientProvider) {
        this.awsClientProvider = awsClientProvider;
    }

    public record DiscoveredTrail(
            String name,
            String arn,
            String s3BucketName,
            boolean isMultiRegionTrail,
            boolean isLogging,
            boolean permissionDenied,
            String statusNote
    ) {}

    public record CloudTrailScanResult(
            List<DiscoveredTrail> trails,
            boolean permissionDenied,
            String errorMessage
    ) {}

    public CloudTrailScanResult getTrails() {
        List<DiscoveredTrail> trails = new ArrayList<>();
        Region region = awsClientProvider.getConfiguredRegion();

        try (CloudTrailClient client = awsClientProvider.createCloudTrailClient(region)) {
            DescribeTrailsResponse response = client.describeTrails();
            for (Trail trail : response.trailList()) {
                String name = trail.name();
                String arn = trail.trailARN();
                String s3 = trail.s3BucketName();
                boolean isMultiRegion = Boolean.TRUE.equals(trail.isMultiRegionTrail());

                boolean isLogging = false;
                boolean permDenied = false;
                String note = "CloudTrail check complete";

                try {
                    GetTrailStatusResponse statusResponse = client.getTrailStatus(
                            GetTrailStatusRequest.builder().name(name).build()
                    );
                    isLogging = Boolean.TRUE.equals(statusResponse.isLogging());
                    if (!isLogging) {
                        note = "Trail logging is stopped";
                    }
                } catch (CloudTrailException e) {
                    permDenied = true;
                    note = "Permission denied: cloudtrail:GetTrailStatus";
                }

                trails.add(new DiscoveredTrail(
                        name,
                        arn,
                        s3,
                        isMultiRegion,
                        isLogging,
                        permDenied,
                        note
                ));
            }

            return new CloudTrailScanResult(trails, false, null);

        } catch (CloudTrailException e) {
            String msg = "CloudTrail permission denied: cloudtrail:DescribeTrails (" + e.getMessage() + ")";
            return new CloudTrailScanResult(List.of(), true, msg);
        } catch (Exception e) {
            return new CloudTrailScanResult(List.of(), true, "CloudTrail query error: " + e.getMessage());
        }
    }
}
