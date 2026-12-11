package com.cspm.backened.cloud;

import com.cspm.backened.users.user;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "cloud_accounts")
public class CloudAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String accountName;

    @Column(nullable = false)
    private String provider = "AWS";

    @Column(nullable = false)
    private String accountIdentifier;

    @Column(nullable = false)
    private String region = "us-east-1";

    @Column(length = 255)
    private String roleArn;

    @Column(length = 255)
    private String remediationRoleArn;

    @Column(length = 100)
    private String externalId;

    @Column(length = 50)
    private String status = "CONNECTED";

    @Column(length = 1000)
    private String lastError;

    @Column(name = "aws_profile", length = 100)
    private String awsProfile;

    @Column(name = "caller_arn", length = 255)
    private String callerArn;

    @Column(name = "caller_identity", length = 150)
    private String callerIdentity;

    @Column(name = "last_validated_at")
    private LocalDateTime lastValidatedAt = LocalDateTime.now();

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    @JsonIgnore
    private user owner;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "organization_id")
    @JsonIgnore
    private com.cspm.backened.org.Organization organization;

    public CloudAccount() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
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

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getLastError() {
        return lastError;
    }

    public void setLastError(String lastError) {
        this.lastError = lastError;
    }

    public LocalDateTime getLastValidatedAt() {
        return lastValidatedAt;
    }

    public void setLastValidatedAt(LocalDateTime lastValidatedAt) {
        this.lastValidatedAt = lastValidatedAt;
    }

    public user getOwner() {
        return owner;
    }

    public void setOwner(user owner) {
        this.owner = owner;
    }

    public com.cspm.backened.org.Organization getOrganization() {
        return organization;
    }

    public void setOrganization(com.cspm.backened.org.Organization organization) {
        this.organization = organization;
    }

    public String getAwsProfile() {
        return awsProfile;
    }

    public void setAwsProfile(String awsProfile) {
        this.awsProfile = awsProfile;
    }

    public String getCallerArn() {
        return callerArn;
    }

    public void setCallerArn(String callerArn) {
        this.callerArn = callerArn;
    }

    public String getCallerIdentity() {
        return callerIdentity;
    }

    public void setCallerIdentity(String callerIdentity) {
        this.callerIdentity = callerIdentity;
    }
}
