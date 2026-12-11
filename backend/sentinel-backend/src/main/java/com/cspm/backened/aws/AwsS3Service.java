package com.cspm.backened.aws;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.*;

import java.util.ArrayList;
import java.util.List;

@Service
public class AwsS3Service {

    private static final Logger log = LoggerFactory.getLogger(AwsS3Service.class);

    private final AwsClientProvider awsClientProvider;

    public AwsS3Service() {
        this.awsClientProvider = new AwsClientProvider();
    }

    @Autowired
    public AwsS3Service(AwsClientProvider awsClientProvider) {
        this.awsClientProvider = awsClientProvider;
    }

    public record DiscoveredBucket(
            String name,
            String arn,
            String creationDate,
            boolean publicAccessBlockConfigured,
            boolean blockPublicAcls,
            boolean ignorePublicAcls,
            boolean blockPublicPolicy,
            boolean restrictPublicBuckets,
            boolean permissionDenied,
            String statusNote
    ) {}

    public List<DiscoveredBucket> getBuckets() {
        List<DiscoveredBucket> results = new ArrayList<>();
        Region region = awsClientProvider.getConfiguredRegion();

        try (S3Client s3Client = awsClientProvider.createS3Client(region)) {
            ListBucketsResponse listResponse = s3Client.listBuckets();
            for (Bucket bucket : listResponse.buckets()) {
                String bucketName = bucket.name();
                String arn = "arn:aws:s3:::" + bucketName;
                String creationDate = bucket.creationDate() != null ? bucket.creationDate().toString() : "UNKNOWN";

                boolean pabConfigured = false;
                boolean blockAcls = false;
                boolean ignoreAcls = false;
                boolean blockPolicy = false;
                boolean restrictBuckets = false;
                boolean permDenied = false;
                String note = "Public access block verified";

                try {
                    GetPublicAccessBlockResponse pabResponse = s3Client.getPublicAccessBlock(
                            GetPublicAccessBlockRequest.builder().bucket(bucketName).build()
                    );
                    PublicAccessBlockConfiguration config = pabResponse.publicAccessBlockConfiguration();
                    if (config != null) {
                        pabConfigured = true;
                        blockAcls = Boolean.TRUE.equals(config.blockPublicAcls());
                        ignoreAcls = Boolean.TRUE.equals(config.ignorePublicAcls());
                        blockPolicy = Boolean.TRUE.equals(config.blockPublicPolicy());
                        restrictBuckets = Boolean.TRUE.equals(config.restrictPublicBuckets());
                    }
                } catch (S3Exception e) {
                    if (e.statusCode() == 404 || (e.awsErrorDetails() != null && "NoSuchPublicAccessBlockConfiguration".equalsIgnoreCase(e.awsErrorDetails().errorCode()))) {
                        pabConfigured = false;
                        note = "No public access block configured on bucket (exposed)";
                    } else if (e.statusCode() == 403 || (e.awsErrorDetails() != null && "AccessDenied".equalsIgnoreCase(e.awsErrorDetails().errorCode()))) {
                        permDenied = true;
                        note = "IAM permission denied: s3:GetBucketPublicAccessBlock";
                    } else {
                        note = "S3 Check Error: " + e.getMessage();
                    }
                } catch (Exception e) {
                    note = "Check unavailable: " + e.getMessage();
                }

                results.add(new DiscoveredBucket(
                        bucketName,
                        arn,
                        creationDate,
                        pabConfigured,
                        blockAcls,
                        ignoreAcls,
                        blockPolicy,
                        restrictBuckets,
                        permDenied,
                        note
                ));
            }
        } catch (Exception e) {
            log.warn("Failed to list S3 buckets: {}", e.getMessage());
        }

        return results;
    }
}
