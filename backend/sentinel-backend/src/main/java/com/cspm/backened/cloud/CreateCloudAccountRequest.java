package com.cspm.backened.cloud;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class CreateCloudAccountRequest {

    @Size(max = 100, message = "Account name must not exceed 100 characters")
    private String accountName;

    private String provider = "AWS";

    @Pattern(regexp = "^$|^\\d{12}$", message = "AWS Account ID must be blank (auto-detected via STS) or a 12-digit number")
    @Size(max = 100, message = "Account identifier must not exceed 100 characters")
    private String accountIdentifier;

    @Size(max = 100, message = "Region must not exceed 100 characters")
    private String region = "us-east-1";

    @Size(max = 100, message = "AWS profile name must not exceed 100 characters")
    private String awsProfile;

    private String roleArn;

    private String remediationRoleArn;

    private String externalId;

    public CreateCloudAccountRequest() {
    }

    public String getAccountName() {
        return accountName;
    }

    public void setAccountName(String accountName) {
        this.accountName = accountName;
    }

    public String getProvider() {
        return provider;
    }

    public void setProvider(String provider) {
        this.provider = provider;
    }

    public String getAccountIdentifier() {
        return accountIdentifier;
    }

    public void setAccountIdentifier(String accountIdentifier) {
        this.accountIdentifier = accountIdentifier;
    }

    public String getRegion() {
        return region;
    }

    public void setRegion(String region) {
        this.region = region;
    }

    public String getAwsProfile() {
        return awsProfile;
    }

    public void setAwsProfile(String awsProfile) {
        this.awsProfile = awsProfile;
    }

    public String getRoleArn() {
        return roleArn;
    }

    public void setRoleArn(String roleArn) {
        this.roleArn = roleArn;
    }

    public String getRemediationRoleArn() {
        return remediationRoleArn;
    }

    public void setRemediationRoleArn(String remediationRoleArn) {
        this.remediationRoleArn = remediationRoleArn;
    }

    public String getExternalId() {
        return externalId;
    }

    public void setExternalId(String externalId) {
        this.externalId = externalId;
    }
}
