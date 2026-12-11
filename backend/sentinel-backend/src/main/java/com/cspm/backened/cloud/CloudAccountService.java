package com.cspm.backened.cloud;

import com.cspm.backened.audit.AuditLogService;
import com.cspm.backened.aws.AwsClientProvider;
import com.cspm.backened.aws.AwsIdentityService;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class CloudAccountService {

    private final CloudAccountRepository cloudAccountRepository;
    private final UserRepository userRepository;
    private final AwsIdentityService awsIdentityService;
    private final AwsClientProvider awsClientProvider;
    private final AuditLogService auditLogService;

    public CloudAccountService(
            CloudAccountRepository cloudAccountRepository,
            UserRepository userRepository,
            AwsIdentityService awsIdentityService,
            AuditLogService auditLogService) {
        this(cloudAccountRepository, userRepository, awsIdentityService, new AwsClientProvider(), auditLogService);
    }

    @Autowired
    public CloudAccountService(
            CloudAccountRepository cloudAccountRepository,
            UserRepository userRepository,
            AwsIdentityService awsIdentityService,
            AwsClientProvider awsClientProvider,
            AuditLogService auditLogService) {

        this.cloudAccountRepository = cloudAccountRepository;
        this.userRepository = userRepository;
        this.awsIdentityService = awsIdentityService;
        this.awsClientProvider = awsClientProvider;
        this.auditLogService = auditLogService;
    }

    public CloudAccount createAccount(
            String email,
            String accountName,
            String provider,
            String accountIdentifier,
            String region,
            String roleArn,
            String remediationRoleArn,
            String externalId) {
        return createAccount(email, accountName, provider, accountIdentifier, region, roleArn, remediationRoleArn, externalId, null);
    }

    public CloudAccount createAccount(
            String email,
            String accountName,
            String provider,
            String accountIdentifier,
            String region,
            String roleArn,
            String remediationRoleArn,
            String externalId,
            String awsProfile) {

        user owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Authenticated user not found"));

        String cleanIdentifier = accountIdentifier != null ? accountIdentifier.trim() : "";
        String cleanRegion = (region != null && !region.isBlank())
                ? region.trim()
                : awsClientProvider.getConfiguredRegion().id();
        String cleanProfile = (awsProfile != null && !awsProfile.isBlank())
                ? awsProfile.trim()
                : awsClientProvider.getConfiguredProfile();
        String cleanRoleArn = (roleArn != null && !roleArn.isBlank()) ? roleArn.trim() : null;
        String cleanRemediationRole = (remediationRoleArn != null && !remediationRoleArn.isBlank()) ? remediationRoleArn.trim() : null;

        // Generate unique External ID for cross-account customer connection if not provided
        String cleanExternalId = (externalId != null && !externalId.isBlank())
                ? externalId.trim()
                : "sentinel-" + UUID.randomUUID().toString().substring(0, 8);

        // Verify STS caller identity / AssumeRole BEFORE saving a connection as CONNECTED
        AwsIdentityService.ValidationResult validation = awsIdentityService.validateConnection(
                cleanIdentifier.isEmpty() ? null : cleanIdentifier,
                cleanRoleArn,
                cleanExternalId,
                cleanRegion,
                cleanProfile
        );

        if (!validation.valid()) {
            // If an existing account record matches the supplied identifier, transition it to ERROR while preserving history
            if (!cleanIdentifier.isEmpty()) {
                cloudAccountRepository
                        .findFirstByAccountIdentifierAndOwnerOrderByLastValidatedAtDesc(cleanIdentifier, owner)
                        .ifPresent(existing -> {
                            existing.setStatus("ERROR");
                            existing.setLastError(validation.message());
                            existing.setLastValidatedAt(validation.verifiedAt() != null ? validation.verifiedAt() : LocalDateTime.now());
                            cloudAccountRepository.save(existing);
                        });
            }

            try {
                auditLogService.logAction(
                        "AWS_ACCOUNT_CONNECTION_FAILED",
                        String.format("Failed AWS STS verification (%s) for profile '%s': %s",
                                validation.errorCategory(), validation.profileName(), validation.message()),
                        owner
                );
            } catch (Exception ignored) {}

            throw new RuntimeException(validation.message());
        }

        String verifiedAccountId = (validation.accountId() != null && !validation.accountId().isBlank())
                ? validation.accountId().trim()
                : cleanIdentifier;

        // Reuse existing account connection for this user + verified AWS Account ID to prevent duplicates and preserve history
        Optional<CloudAccount> existingOpt = cloudAccountRepository
                .findFirstByAccountIdentifierAndOwnerOrderByLastValidatedAtDesc(verifiedAccountId, owner);

        CloudAccount account = existingOpt.orElseGet(CloudAccount::new);
        boolean isReconnect = existingOpt.isPresent();

        String resolvedName;
        if (accountName != null && !accountName.isBlank()) {
            resolvedName = accountName.trim();
        } else if (isReconnect && account.getAccountName() != null && !account.getAccountName().isBlank()) {
            resolvedName = account.getAccountName();
        } else if (validation.identityName() != null && !validation.identityName().isBlank()) {
            resolvedName = "AWS (" + verifiedAccountId + " · " + validation.identityName() + ")";
        } else {
            resolvedName = "AWS Account (" + verifiedAccountId + ")";
        }

        account.setAccountName(resolvedName);
        account.setProvider(provider != null ? provider.trim().toUpperCase() : "AWS");
        account.setAccountIdentifier(verifiedAccountId);
        account.setRegion(validation.region() != null ? validation.region() : cleanRegion);
        account.setAwsProfile(validation.profileName());
        account.setCallerArn(validation.arn());
        account.setCallerIdentity(validation.identityName());
        account.setRoleArn(cleanRoleArn);
        account.setRemediationRoleArn(cleanRemediationRole);
        if (account.getExternalId() == null || account.getExternalId().isBlank() || (externalId != null && !externalId.isBlank())) {
            account.setExternalId(cleanExternalId);
        }
        account.setStatus("CONNECTED");
        account.setLastError(null);
        account.setLastValidatedAt(validation.verifiedAt() != null ? validation.verifiedAt() : LocalDateTime.now());
        account.setOwner(owner);

        awsClientProvider.evictCachedSessions(account);
        CloudAccount saved = cloudAccountRepository.save(account);

        try {
            auditLogService.logAction(
                    isReconnect ? "AWS_ACCOUNT_RECONNECTED" : "AWS_ACCOUNT_CONNECTED",
                    String.format("%s AWS Account %s [%s] via %s (%s). Status: CONNECTED.",
                            isReconnect ? "Reconnected" : "Connected",
                            saved.getAccountIdentifier(),
                            saved.getRegion(),
                            cleanRoleArn != null ? "role " + cleanRoleArn : "profile '" + saved.getAwsProfile() + "'",
                            validation.arn() != null ? validation.arn() : "STS verified"),
                    owner
            );
        } catch (Exception ignored) {
            // Ignore audit logging failures
        }

        return saved;
    }

    public List<CloudAccount> getMyAccounts(String email) {
        if (email == null || email.isBlank()) {
            return Collections.emptyList();
        }

        user owner = userRepository.findByEmail(email).orElse(null);
        if (owner == null) {
            return Collections.emptyList();
        }

        // Strictly tenant-isolated: return ONLY accounts owned by the authenticated user
        return cloudAccountRepository.findByOwner(owner);
    }

    public CloudAccount getMyAccount(Long accountId, String email) {
        user owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Authenticated user not found"));

        return cloudAccountRepository
                .findByIdAndOwner(accountId, owner)
                .orElseThrow(() -> new RuntimeException("Cloud account not found or access denied"));
    }

    /**
     * Resolves the single authoritative CloudAccount for data queries and scans.
     * - When requestedAccountId is supplied: strictly enforces owner authorization (IDOR/BOLA check).
     * - When requestedAccountId is null: selects the user's most recently validated CONNECTED account,
     *   returning Optional.empty() when no connected account is active so disconnected/historical
     *   accounts are never mixed unintentionally.
     */
    public java.util.Optional<CloudAccount> resolveTargetAccount(String email, Long requestedAccountId) {
        if (email == null || email.isBlank()) {
            return java.util.Optional.empty();
        }

        user owner = userRepository.findByEmail(email).orElse(null);
        if (owner == null) {
            if (requestedAccountId != null) {
                throw new RuntimeException("Authenticated user not found");
            }
            return java.util.Optional.empty();
        }

        if (requestedAccountId != null) {
            CloudAccount explicit = cloudAccountRepository
                    .findByIdAndOwner(requestedAccountId, owner)
                    .orElseThrow(() -> new RuntimeException("Cloud account not found or access denied"));
            return java.util.Optional.of(explicit);
        }

        return cloudAccountRepository.findByOwner(owner).stream()
                .filter(a -> "CONNECTED".equalsIgnoreCase(a.getStatus()))
                .sorted(java.util.Comparator
                        .comparing(CloudAccount::getLastValidatedAt,
                                java.util.Comparator.nullsLast(java.util.Comparator.reverseOrder()))
                        .thenComparing(CloudAccount::getId,
                                java.util.Comparator.nullsLast(java.util.Comparator.reverseOrder())))
                .findFirst();
    }

    public CloudAccount verifyAccount(Long accountId, String email) {
        return verifyAccount(accountId, email, null, null);
    }

    public CloudAccount verifyAccount(Long accountId, String email, String regionOverride, String profileOverride) {
        CloudAccount account = getMyAccount(accountId, email);
        awsClientProvider.evictCachedSessions(account);

        String targetRegion = (regionOverride != null && !regionOverride.isBlank())
                ? regionOverride.trim()
                : account.getRegion();
        String targetProfile = (profileOverride != null && !profileOverride.isBlank())
                ? profileOverride.trim()
                : account.getAwsProfile();

        AwsIdentityService.ValidationResult validation = awsIdentityService.validateConnection(
                account.getAccountIdentifier(),
                account.getRoleArn(),
                account.getExternalId(),
                targetRegion,
                targetProfile
        );

        if (validation.valid()) {
            account.setStatus("CONNECTED");
            account.setLastError(null);
            if (validation.accountId() != null && !validation.accountId().isBlank()) {
                account.setAccountIdentifier(validation.accountId());
            }
            account.setRegion(validation.region() != null ? validation.region() : targetRegion);
            account.setAwsProfile(validation.profileName());
            account.setCallerArn(validation.arn());
            account.setCallerIdentity(validation.identityName());
        } else {
            account.setStatus("ERROR");
            account.setLastError(validation.message());
            if (targetProfile != null && !targetProfile.isBlank()) {
                account.setAwsProfile(targetProfile);
            }
        }
        account.setLastValidatedAt(validation.verifiedAt() != null ? validation.verifiedAt() : LocalDateTime.now());

        CloudAccount saved = cloudAccountRepository.save(account);

        try {
            auditLogService.logAction(
                    "AWS_ACCOUNT_VERIFIED",
                    String.format("Verified AWS Account %s [profile=%s, region=%s]. Result: %s - %s",
                            saved.getAccountIdentifier(),
                            saved.getAwsProfile(),
                            saved.getRegion(),
                            saved.getStatus(),
                            validation.message()),
                    account.getOwner()
            );
        } catch (Exception ignored) {
        }

        return saved;
    }

    public CloudAccount disconnectAccount(Long accountId, String email) {
        CloudAccount account = getMyAccount(accountId, email);
        awsClientProvider.evictCachedSessions(account);
        account.setStatus("DISCONNECTED");
        account.setLastError(null);
        account.setLastValidatedAt(LocalDateTime.now());
        CloudAccount saved = cloudAccountRepository.save(account);

        try {
            auditLogService.logAction(
                    "AWS_ACCOUNT_DISCONNECTED",
                    "Disconnected AWS Account " + account.getAccountIdentifier() + " (historical scan data and findings preserved).",
                    account.getOwner()
            );
        } catch (Exception ignored) {
        }

        return saved;
    }
}
