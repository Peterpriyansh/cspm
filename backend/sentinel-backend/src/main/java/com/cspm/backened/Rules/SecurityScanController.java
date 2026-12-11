package com.cspm.backened.Rules;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.aws.AwsFullScanService;
import com.cspm.backened.aws.AwsIdentityService;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountRepository;
import com.cspm.backened.cloud.CloudAccountService;
import com.cspm.backened.scan.ScanHistory;
import com.cspm.backened.scan.ScanHistoryRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/security-scan")
public class SecurityScanController {

    private final SecurityScanService securityScanService;
    private final AwsFullScanService awsFullScanService;
    private final AwsIdentityService awsIdentityService;
    private final ScanHistoryRepository scanHistoryRepository;
    private final CloudAccountRepository cloudAccountRepository;
    private final CloudAccountService cloudAccountService;

    public SecurityScanController(
            SecurityScanService securityScanService,
            AwsFullScanService awsFullScanService,
            AwsIdentityService awsIdentityService,
            ScanHistoryRepository scanHistoryRepository,
            CloudAccountRepository cloudAccountRepository,
            CloudAccountService cloudAccountService) {
        this.securityScanService = securityScanService;
        this.awsFullScanService = awsFullScanService;
        this.awsIdentityService = awsIdentityService;
        this.scanHistoryRepository = scanHistoryRepository;
        this.cloudAccountRepository = cloudAccountRepository;
        this.cloudAccountService = cloudAccountService;
    }

    public record AccountSummary(Long id, String accountName, String accountIdentifier) {}

    public record ScanHistoryDto(
            Long id,
            String status,
            int findingsCount,
            int resourcesScanned,
            String scanScope,
            String errorSummary,
            String coverageDetails,
            LocalDateTime scannedAt,
            LocalDateTime completedAt,
            AccountSummary cloudAccount
    ) {
        public static ScanHistoryDto from(ScanHistory h) {
            AccountSummary acc = null;
            if (h.getCloudAccount() != null) {
                acc = new AccountSummary(
                        h.getCloudAccount().getId(),
                        h.getCloudAccount().getAccountName(),
                        h.getCloudAccount().getAccountIdentifier()
                );
            }
            return new ScanHistoryDto(
                    h.getId(),
                    h.getStatus(),
                    h.getFindingsCount(),
                    h.getResourcesScanned(),
                    h.getScanScope(),
                    h.getErrorSummary(),
                    h.getCoverageDetails(),
                    h.getScannedAt(),
                    h.getCompletedAt(),
                    acc
            );
        }
    }

    @PostMapping("/run")
    public ResponseEntity<?> runFullScan(
            @RequestParam(required = false, defaultValue = "us-east-1") String region,
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {

        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        try {
            AwsFullScanService.FullScanResult result = awsFullScanService.runFullAwsScanForAccount(
                    authentication.getName(),
                    accountId,
                    region
            );
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", "Scan failed: " + e.getMessage()));
        }
    }

    @GetMapping("/connection")
    public ResponseEntity<?> checkConnection(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) String profile,
            @RequestParam(required = false) String region,
            Authentication authentication) {

        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        if (accountId != null) {
            // Strictly enforce ownership — reject unauthorized access (IDOR/BOLA)
            CloudAccount acc = cloudAccountService.getMyAccount(accountId, authentication.getName());
            String targetRegion = (region != null && !region.isBlank()) ? region : acc.getRegion();
            String targetProfile = (profile != null && !profile.isBlank()) ? profile : acc.getAwsProfile();
            AwsIdentityService.ValidationResult res = awsIdentityService.validateConnection(
                    acc.getAccountIdentifier(),
                    acc.getRoleArn(),
                    acc.getExternalId(),
                    targetRegion,
                    targetProfile
            );
            return ResponseEntity.ok(new AwsIdentityService.IdentityInfo(
                    res.accountId(),
                    res.arn(),
                    res.userId(),
                    res.identityName(),
                    res.identityType(),
                    res.profileName(),
                    res.region(),
                    res.valid(),
                    res.status(),
                    res.errorCategory(),
                    res.message(),
                    res.verifiedAt()
            ));
        }

        AwsIdentityService.IdentityInfo info = awsIdentityService.getCallerIdentity(profile, region);
        return ResponseEntity.ok(info);
    }

    public ResponseEntity<List<ScanHistoryDto>> getHistory(Authentication authentication) {
        return getHistory(null, authentication);
    }

    @GetMapping("/history")
    public ResponseEntity<List<ScanHistoryDto>> getHistory(
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        List<ScanHistoryDto> list = cloudAccountService
                .resolveTargetAccount(authentication.getName(), accountId)
                .map(acc -> scanHistoryRepository.findByCloudAccount_IdOrderByScannedAtDesc(acc.getId()))
                .orElseGet(List::of)
                .stream()
                .map(ScanHistoryDto::from)
                .toList();

        return ResponseEntity.ok(list);
    }

    @PostMapping("/resources/{resourceId}")
    public ResponseEntity<?> scanResource(
            @PathVariable Long resourceId,
            Authentication authentication) {

        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        try {
            List<Finding> findings = securityScanService.scanResource(resourceId, authentication.getName());
            return ResponseEntity.ok(Map.of(
                    "resourceId", resourceId,
                    "findingsCount", findings.size(),
                    "message", "Security scan completed",
                    "findings", findings
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }
}
