package com.cspm.backened.risk;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountRepository;
import com.cspm.backened.cloud.CloudAccountService;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.*;

@RestController
@RequestMapping("/api/risk")
public class RiskCenterController {

    private final CloudResourceRepository cloudResourceRepository;
    private final FindingRepository findingRepository;
    private final CloudAccountRepository cloudAccountRepository;
    private final CloudAccountService cloudAccountService;

    public RiskCenterController(
            CloudResourceRepository cloudResourceRepository,
            FindingRepository findingRepository,
            CloudAccountRepository cloudAccountRepository,
            CloudAccountService cloudAccountService) {
        this.cloudResourceRepository = cloudResourceRepository;
        this.findingRepository = findingRepository;
        this.cloudAccountRepository = cloudAccountRepository;
        this.cloudAccountService = cloudAccountService;
    }

    public record RiskFactorDto(
            String id,
            String title,
            String category,
            String severity,
            int affectedAssets,
            int riskPoints,
            String recommendation
    ) {}

    public record HighRiskAssetDto(
            Long id,
            String resourceId,
            String resourceName,
            String resourceType,
            String region,
            String accountName,
            int riskScore,
            String riskLevel,
            int openFindingsCount,
            String topFindingTitle
    ) {}

    public record RiskCenterResponseDto(
            int overallRiskScore,
            String riskLevel,
            int totalResources,
            int exposedAssetsCount,
            int criticalFindingsCount,
            int highFindingsCount,
            int potentialScoreImprovement,
            List<RiskFactorDto> topRiskFactors,
            List<HighRiskAssetDto> highRiskAssets,
            Map<String, Integer> riskDistribution
    ) {}

    public ResponseEntity<RiskCenterResponseDto> getRiskOverview(Authentication authentication) {
        return getRiskOverview(null, authentication);
    }

    @GetMapping
    public ResponseEntity<RiskCenterResponseDto> getRiskOverview(
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = authentication.getName();
        Optional<CloudAccount> targetAccount = cloudAccountService.resolveTargetAccount(email, accountId);
        List<CloudResource> resources = targetAccount
                .map(cloudResourceRepository::findByCloudAccount)
                .orElseGet(Collections::emptyList);
        List<Finding> findings = targetAccount
                .map(acc -> findingRepository.findByCloudResource_CloudAccount_IdOrderByLastSeenDesc(acc.getId()))
                .orElseGet(Collections::emptyList);

        List<Finding> openFindings = findings.stream()
                .filter(f -> !"RESOLVED".equalsIgnoreCase(f.getStatus()) && !"SUPPRESSED".equalsIgnoreCase(f.getStatus()))
                .toList();

        long critCount = openFindings.stream().filter(f -> "CRITICAL".equalsIgnoreCase(f.getSeverity())).count();
        long highCount = openFindings.stream().filter(f -> "HIGH".equalsIgnoreCase(f.getSeverity())).count();
        long medCount = openFindings.stream().filter(f -> "MEDIUM".equalsIgnoreCase(f.getSeverity())).count();
        long lowCount = openFindings.stream().filter(f -> "LOW".equalsIgnoreCase(f.getSeverity())).count();

        // Calculate overall risk score (0 to 100, where 0 is safest, 100 is maximum risk)
        int rawRisk = (int) ((critCount * 30) + (highCount * 18) + (medCount * 6) + (lowCount * 2));
        int overallRiskScore = Math.min(100, rawRisk);

        String riskLevel = "LOW";
        if (overallRiskScore >= 70 || critCount > 0) {
            riskLevel = "CRITICAL";
        } else if (overallRiskScore >= 45 || highCount > 0) {
            riskLevel = "HIGH";
        } else if (overallRiskScore >= 20 || medCount > 0) {
            riskLevel = "MEDIUM";
        }

        // Exposed assets: Public S3 or Security Groups with 0.0.0.0/0
        int exposedAssets = 0;
        for (CloudResource r : resources) {
            String cfg = r.getConfiguration() != null ? r.getConfiguration().toLowerCase() : "";
            if (cfg.contains("0.0.0.0/0") || cfg.contains("\"public\"") || cfg.contains("publicly accessible")) {
                exposedAssets++;
            }
        }

        // Map findings to top risk factors
        Map<String, List<Finding>> findingsByRule = new HashMap<>();
        for (Finding f : openFindings) {
            findingsByRule.computeIfAbsent(f.getRuleId(), k -> new ArrayList<>()).add(f);
        }

        List<RiskFactorDto> riskFactors = new ArrayList<>();
        findingsByRule.forEach((ruleId, list) -> {
            Finding sample = list.get(0);
            int points = "CRITICAL".equalsIgnoreCase(sample.getSeverity()) ? 30 * list.size() : 15 * list.size();
            riskFactors.add(new RiskFactorDto(
                    ruleId,
                    sample.getTitle(),
                    sample.getCloudResource() != null ? sample.getCloudResource().getResourceType() : "Cloud Resource",
                    sample.getSeverity(),
                    list.size(),
                    points,
                    sample.getRemediation() != null && !sample.getRemediation().isBlank()
                            ? sample.getRemediation()
                            : "Apply automated security remediation in Sentinel Operations."
            ));
        });
        riskFactors.sort(Comparator.comparingInt(RiskFactorDto::riskPoints).reversed());

        // Group findings by resource to find high-risk assets
        Map<Long, List<Finding>> findingsByResource = new HashMap<>();
        for (Finding f : openFindings) {
            if (f.getCloudResource() != null) {
                findingsByResource.computeIfAbsent(f.getCloudResource().getId(), k -> new ArrayList<>()).add(f);
            }
        }

        List<HighRiskAssetDto> highRiskAssets = new ArrayList<>();
        for (CloudResource r : resources) {
            List<Finding> resFindings = findingsByResource.getOrDefault(r.getId(), Collections.emptyList());
            if (!resFindings.isEmpty()) {
                long c = resFindings.stream().filter(f -> "CRITICAL".equalsIgnoreCase(f.getSeverity())).count();
                long h = resFindings.stream().filter(f -> "HIGH".equalsIgnoreCase(f.getSeverity())).count();
                int assetRisk = (int) Math.min(100, (c * 40) + (h * 20) + (resFindings.size() * 5));
                String assetLevel = c > 0 ? "CRITICAL" : (h > 0 ? "HIGH" : "MEDIUM");

                String accName = (r.getCloudAccount() != null) ? r.getCloudAccount().getAccountName() : "AWS Account";

                highRiskAssets.add(new HighRiskAssetDto(
                        r.getId(),
                        r.getResourceId(),
                        r.getResourceName(),
                        r.getResourceType(),
                        r.getRegion(),
                        accName,
                        assetRisk,
                        assetLevel,
                        resFindings.size(),
                        resFindings.get(0).getTitle()
                ));
            }
        }
        highRiskAssets.sort(Comparator.comparingInt(HighRiskAssetDto::riskScore).reversed());

        int potentialImprovement = Math.min(100, (int) (critCount * 25 + highCount * 15));

        Map<String, Integer> distribution = Map.of(
                "CRITICAL", (int) critCount,
                "HIGH", (int) highCount,
                "MEDIUM", (int) medCount,
                "LOW", (int) lowCount
        );

        return ResponseEntity.ok(new RiskCenterResponseDto(
                overallRiskScore,
                riskLevel,
                resources.size(),
                exposedAssets,
                (int) critCount,
                (int) highCount,
                potentialImprovement,
                riskFactors.stream().limit(6).toList(),
                highRiskAssets.stream().limit(10).toList(),
                distribution
        ));
    }
}
