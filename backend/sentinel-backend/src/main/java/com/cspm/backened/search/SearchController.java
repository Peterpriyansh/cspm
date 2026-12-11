package com.cspm.backened.search;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.Rules.SecurityRule;
import com.cspm.backened.Rules.SecurityRuleRepository;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountRepository;
import com.cspm.backened.cloud.CloudAccountService;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/search")
public class SearchController {

    private final FindingRepository findingRepository;
    private final CloudResourceRepository cloudResourceRepository;
    private final CloudAccountRepository cloudAccountRepository;
    private final SecurityRuleRepository securityRuleRepository;
    private final CloudAccountService cloudAccountService;

    public SearchController(
            FindingRepository findingRepository,
            CloudResourceRepository cloudResourceRepository,
            CloudAccountRepository cloudAccountRepository,
            SecurityRuleRepository securityRuleRepository,
            CloudAccountService cloudAccountService) {
        this.findingRepository = findingRepository;
        this.cloudResourceRepository = cloudResourceRepository;
        this.cloudAccountRepository = cloudAccountRepository;
        this.securityRuleRepository = securityRuleRepository;
        this.cloudAccountService = cloudAccountService;
    }

    public record SearchResultDto(
            String type,
            String label,
            String sub,
            String to
    ) {}

    public ResponseEntity<List<SearchResultDto>> search(String query, Authentication authentication) {
        return search(query, null, authentication);
    }

    @GetMapping
    public ResponseEntity<List<SearchResultDto>> search(
            @RequestParam(name = "q", defaultValue = "") String query,
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {

        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        if (query.trim().isEmpty()) {
            return ResponseEntity.ok(List.of());
        }

        String email = authentication.getName();
        String lowerQuery = query.toLowerCase().trim();
        List<SearchResultDto> results = new ArrayList<>();

        Optional<CloudAccount> targetAccount = cloudAccountService.resolveTargetAccount(email, accountId);

        // 1. Account-scoped findings
        List<Finding> findings = targetAccount
                .map(acc -> findingRepository.findByCloudResource_CloudAccount_IdOrderByLastSeenDesc(acc.getId()))
                .orElseGet(Collections::emptyList);
        for (Finding f : findings) {
            boolean matches = (f.getTitle() != null && f.getTitle().toLowerCase().contains(lowerQuery))
                    || (f.getRuleId() != null && f.getRuleId().toLowerCase().contains(lowerQuery))
                    || (f.getDescription() != null && f.getDescription().toLowerCase().contains(lowerQuery))
                    || (f.getCloudResource() != null && f.getCloudResource().getResourceName() != null && f.getCloudResource().getResourceName().toLowerCase().contains(lowerQuery));
            if (matches) {
                results.add(new SearchResultDto(
                        "Finding",
                        f.getTitle(),
                        f.getRuleId() + " · " + f.getSeverity(),
                        "/findings/" + f.getId()
                ));
            }
        }

        // 2. Account-scoped resources
        List<CloudResource> resources = targetAccount
                .map(cloudResourceRepository::findByCloudAccount)
                .orElseGet(Collections::emptyList);
        for (CloudResource r : resources) {
            boolean matches = (r.getResourceName() != null && r.getResourceName().toLowerCase().contains(lowerQuery))
                    || (r.getResourceId() != null && r.getResourceId().toLowerCase().contains(lowerQuery))
                    || (r.getResourceType() != null && r.getResourceType().toLowerCase().contains(lowerQuery));
            if (matches) {
                results.add(new SearchResultDto(
                        "Asset",
                        r.getResourceName() != null ? r.getResourceName() : r.getResourceId(),
                        r.getResourceType() + " (" + (r.getRegion() != null ? r.getRegion() : "global") + ")",
                        "/assets"
                ));
            }
        }

        // 3. Selected account (if any) or owned accounts when searching specifically
        List<CloudAccount> accounts = targetAccount.map(List::of)
                .orElseGet(() -> cloudAccountRepository.findByOwner_Email(email));
        for (CloudAccount a : accounts) {
            boolean matches = (a.getAccountName() != null && a.getAccountName().toLowerCase().contains(lowerQuery))
                    || (a.getAccountIdentifier() != null && a.getAccountIdentifier().toLowerCase().contains(lowerQuery));
            if (matches) {
                results.add(new SearchResultDto(
                        "Account",
                        a.getAccountName(),
                        "AWS " + a.getAccountIdentifier(),
                        "/accounts"
                ));
            }
        }

        // 4. Security Rules
        List<SecurityRule> rules = securityRuleRepository.findAll();
        for (SecurityRule sr : rules) {
            boolean matches = (sr.getName() != null && sr.getName().toLowerCase().contains(lowerQuery))
                    || (sr.getRuleId() != null && sr.getRuleId().toLowerCase().contains(lowerQuery))
                    || (sr.getDescription() != null && sr.getDescription().toLowerCase().contains(lowerQuery));
            if (matches) {
                results.add(new SearchResultDto(
                        "Rule",
                        sr.getName(),
                        sr.getRuleId() + " (" + sr.getSeverity() + ")",
                        "/rules"
                ));
            }
        }

        // Limit to 20 results for responsive autocomplete
        if (results.size() > 20) {
            results = results.subList(0, 20);
        }

        return ResponseEntity.ok(results);
    }
}
