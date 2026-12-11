package com.cspm.backened.cloud;

import java.time.LocalDateTime;

public class CloudAccountResponse {

    private Long id;
    private String accountName;
    private String provider;
    private String accountIdentifier;
    private String region;
    private String awsProfile;
    private String callerArn;
    private String callerIdentity;
    private String roleArn;
    private String remediationRoleArn;
    private String externalId;
    private String status;
    private String lastError;
    private LocalDateTime lastValidatedAt;

    public CloudAccountResponse() {
    }

    public CloudAccountResponse(
            Long id,
            String accountName,
            String provider,
            String accountIdentifier,
            String region,
            String awsProfile,
            String callerArn,
            String callerIdentity,
            String roleArn,
            String remediationRoleArn,
            String externalId,
            String status,
            String lastError,
            LocalDateTime lastValidatedAt) {
        this.id = id;
        this.accountName = accountName;
        this.provider = provider;
        this.accountIdentifier = accountIdentifier;
        this.region = region;
        this.awsProfile = awsProfile;
        this.callerArn = callerArn;
        this.callerIdentity = callerIdentity;
        this.roleArn = roleArn;
        this.remediationRoleArn = remediationRoleArn;
        this.externalId = externalId;
        this.status = status;
        this.lastError = lastError;
        this.lastValidatedAt = lastValidatedAt;
    }

    public static CloudAccountResponse fromEntity(CloudAccount a) {
        return new CloudAccountResponse(
                a.getId(),
                a.getAccountName(),
                a.getProvider(),
                a.getAccountIdentifier(),
                a.getRegion(),
                a.getAwsProfile(),
                a.getCallerArn(),
                a.getCallerIdentity(),
                a.getRoleArn(),
                a.getRemediationRoleArn(),
                a.getExternalId(),
                a.getStatus(),
                a.getLastError(),
                a.getLastValidatedAt()
        );
    }

    public Long getId() {
        return id;
    }

    public String getAccountName() {
        return accountName;
    }

    public String getProvider() {
        return provider;
    }

    public String getAccountIdentifier() {
        return accountIdentifier;
    }

    public String getRegion() {
        return region;
    }

    public String getAwsProfile() {
        return awsProfile;
    }

    public String getCallerArn() {
        return callerArn;
    }

    public String getCallerIdentity() {
        return callerIdentity;
    }

    public String getRoleArn() {
        return roleArn;
    }

    public String getRemediationRoleArn() {
        return remediationRoleArn;
    }

    public String getExternalId() {
        return externalId;
    }

    public String getStatus() {
        return status;
    }

    public String getLastError() {
        return lastError;
    }

    public LocalDateTime getLastValidatedAt() {
        return lastValidatedAt;
    }
}
