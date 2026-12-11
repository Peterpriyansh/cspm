package com.cspm.backened.trends;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountService;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;
import com.cspm.backened.scan.ScanHistory;
import com.cspm.backened.scan.ScanHistoryRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/trends")
public class TrendController {

    private final ScanHistoryRepository scanHistoryRepository;
    private final FindingRepository findingRepository;
    private final CloudResourceRepository cloudResourceRepository;
    private final CloudAccountService cloudAccountService;

    public TrendController(
            ScanHistoryRepository scanHistoryRepository,
            FindingRepository findingRepository,
            CloudResourceRepository cloudResourceRepository,
            CloudAccountService cloudAccountService) {
        this.scanHistoryRepository = scanHistoryRepository;
        this.findingRepository = findingRepository;
        this.cloudResourceRepository = cloudResourceRepository;
        this.cloudAccountService = cloudAccountService;
    }

    public record TrendPointDto(
            String date,
            int score,
            int risk,
            int findings,
            int resolved,
            int compliance
    ) {}

    public ResponseEntity<List<TrendPointDto>> getTrends(Authentication authentication) {
        return getTrends(null, authentication);
    }

    @GetMapping
    public ResponseEntity<List<TrendPointDto>> getTrends(
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = authentication.getName();
        Optional<CloudAccount> targetAccount = cloudAccountService.resolveTargetAccount(email, accountId);
        List<ScanHistory> scans = targetAccount
                .map(acc -> scanHistoryRepository.findByCloudAccount_IdOrderByScannedAtDesc(acc.getId()))
                .orElseGet(Collections::emptyList);
        List<Finding> findings = targetAccount
                .map(acc -> findingRepository.findByCloudResource_CloudAccount_IdOrderByLastSeenDesc(acc.getId()))
                .orElseGet(Collections::emptyList);
        List<CloudResource> resources = targetAccount
                .map(cloudResourceRepository::findByCloudAccount)
                .orElseGet(Collections::emptyList);

        // If no scans have been performed yet
        if (scans.isEmpty()) {
            if (resources.isEmpty()) {
                return ResponseEntity.ok(Collections.emptyList());
            }

            // Current state baseline
            long openCount = findings.stream().filter(f -> !"RESOLVED".equalsIgnoreCase(f.getStatus())).count();
            long resolvedCount = findings.stream().filter(f -> "RESOLVED".equalsIgnoreCase(f.getStatus())).count();
            long critCount = findings.stream().filter(f -> "CRITICAL".equalsIgnoreCase(f.getSeverity()) && !"RESOLVED".equalsIgnoreCase(f.getStatus())).count();
            long highCount = findings.stream().filter(f -> "HIGH".equalsIgnoreCase(f.getSeverity()) && !"RESOLVED".equalsIgnoreCase(f.getStatus())).count();

            int deductions = (int) ((critCount * 25) + (highCount * 15) + ((openCount - critCount - highCount) * 5));
            int score = Math.max(10, Math.min(100, 100 - deductions));

            return ResponseEntity.ok(List.of(new TrendPointDto(
                    LocalDate.now().toString(),
                    score,
                    100 - score,
                    (int) openCount,
                    (int) resolvedCount,
                    score
            )));
        }

        // Aggregate chronological timeline from user's scan history
        List<ScanHistory> chronologicalScans = new ArrayList<>(scans);
        Collections.reverse(chronologicalScans);

        long totalResolved = findings.stream().filter(f -> "RESOLVED".equalsIgnoreCase(f.getStatus())).count();

        Map<String, TrendPointDto> pointsByDate = new LinkedHashMap<>();
        for (ScanHistory s : chronologicalScans) {
            String dateKey = s.getScannedAt() != null
                    ? s.getScannedAt().toLocalDate().toString()
                    : LocalDate.now().toString();

            int findingsCount = s.getFindingsCount();
            int score = Math.max(10, Math.min(100, 100 - (findingsCount * 10)));
            int risk = 100 - score;

            pointsByDate.put(dateKey, new TrendPointDto(
                    dateKey,
                    score,
                    risk,
                    findingsCount,
                    (int) totalResolved,
                    score
            ));
        }

        return ResponseEntity.ok(new ArrayList<>(pointsByDate.values()));
    }
}
