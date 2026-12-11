package com.cspm.backened.policies;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.Rules.SecurityRule;
import com.cspm.backened.Rules.SecurityRuleRepository;
import com.cspm.backened.cloud.CloudAccount;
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
@RequestMapping("/api/policies")
public class PolicyController {

    private final SecurityRuleRepository securityRuleRepository;
    private final FindingRepository findingRepository;
    private final CloudResourceRepository cloudResourceRepository;
    private final CloudAccountService cloudAccountService;

    public PolicyController(
            SecurityRuleRepository securityRuleRepository,
            FindingRepository findingRepository,
            CloudResourceRepository cloudResourceRepository,
            CloudAccountService cloudAccountService) {
        this.securityRuleRepository = securityRuleRepository;
        this.findingRepository = findingRepository;
        this.cloudResourceRepository = cloudResourceRepository;
        this.cloudAccountService = cloudAccountService;
    }

    public record PolicyRuleStatusDto(
            String ruleId,
            String name,
            String severity,
            String resourceType,
            boolean passing,
            int violationCount
    ) {}

    public record SecurityPolicyDto(
            String id,
            String name,
            String description,
            String category,
            String benchmarkReference,
            int totalRules,
            int passingRules,
            int violatingRules,
            int compliancePercentage,
            List<PolicyRuleStatusDto> rules
    ) {}

    public record PoliciesOverviewResponseDto(
            int overallCompliancePercentage,
            int totalPolicies,
            int totalControls,
            int passingControls,
            int failingControls,
            List<SecurityPolicyDto> policies
    ) {}

    public ResponseEntity<PoliciesOverviewResponseDto> getPolicies(Authentication authentication) {
        return getPolicies(null, authentication);
    }

    @GetMapping
    public ResponseEntity<PoliciesOverviewResponseDto> getPolicies(
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = authentication.getName();
        List<SecurityRule> allRules = securityRuleRepository.findAll();
        Optional<CloudAccount> targetAccount = cloudAccountService.resolveTargetAccount(email, accountId);

        List<Finding> openFindings = targetAccount
                .map(acc -> findingRepository.findByCloudResource_CloudAccount_IdOrderByLastSeenDesc(acc.getId()))
                .orElseGet(Collections::emptyList)
                .stream()
                .filter(f -> !"RESOLVED".equalsIgnoreCase(f.getStatus()) && !"SUPPRESSED".equalsIgnoreCase(f.getStatus()))
                .toList();

        List<CloudResource> resources = targetAccount
                .map(cloudResourceRepository::findByCloudAccount)
                .orElseGet(Collections::emptyList);

        // Count violations per rule
        Map<String, Integer> violationsPerRule = new HashMap<>();
        for (Finding f : openFindings) {
            if (f.getRuleId() != null) {
                violationsPerRule.put(f.getRuleId(), violationsPerRule.getOrDefault(f.getRuleId(), 0) + 1);
            }
        }

        // Framework 1: CIS AWS Foundations Benchmark
        List<String> cisRuleIds = List.of("CSPM-IAM-001", "CSPM-S3-001", "CSPM-S3-002", "CSPM-S3-003", "CSPM-EC2-001", "CSPM-EC2-002", "CSPM-CT-001", "CSPM-CT-002");
        SecurityPolicyDto cisPolicy = buildPolicy(
                "POL-CIS-01",
                "CIS Amazon Web Services Foundations Benchmark",
                "Prescriptive industry configuration guidelines for establishing a secure AWS cloud architecture posture.",
                "Compliance & Benchmarks",
                "CIS AWS Benchmark v3.0.0",
                cisRuleIds,
                allRules,
                violationsPerRule,
                resources.isEmpty()
        );

        // Framework 2: Data Protection & S3 Hardening
        List<String> dataRuleIds = List.of("CSPM-S3-001", "CSPM-S3-002", "CSPM-S3-003", "CSPM-BAK-001");
        SecurityPolicyDto dataPolicy = buildPolicy(
                "POL-DATA-01",
                "Cloud Data Protection & Storage Hardening Policy",
                "Enforces strict access controls, public exposure blocks, and default encryption at rest across S3 buckets and EBS volumes.",
                "Data Security",
                "NIST SP 800-53 Rev. 5 (SC-13, SC-28)",
                dataRuleIds,
                allRules,
                violationsPerRule,
                resources.isEmpty()
        );

        // Framework 3: Network & Perimeter Defense Policy
        List<String> netRuleIds = List.of("CSPM-EC2-001", "CSPM-EC2-002");
        SecurityPolicyDto netPolicy = buildPolicy(
                "POL-NET-01",
                "Network Perimeter & Inbound Access Control Policy",
                "Prohibits unrestricted administrative ports (SSH 22, RDP 3389) open to the public internet (0.0.0.0/0).",
                "Network Security",
                "PCI-DSS v4.0 Req 1.3 / ISO 27001 A.13.1",
                netRuleIds,
                allRules,
                violationsPerRule,
                resources.isEmpty()
        );

        // Framework 4: Identity Governance & MFA Enforcement
        List<String> iamRuleIds = List.of("CSPM-IAM-001", "CSPM-CT-001", "CSPM-CT-002");
        SecurityPolicyDto iamPolicy = buildPolicy(
                "POL-IAM-01",
                "Identity Governance & Audit Logging Policy",
                "Mandates Multi-Factor Authentication (MFA) across all users and verified multi-region CloudTrail logging.",
                "Identity & Access",
                "SOC 2 Type II CC6.1 / CC6.2",
                iamRuleIds,
                allRules,
                violationsPerRule,
                resources.isEmpty()
        );

        List<SecurityPolicyDto> policies = List.of(cisPolicy, dataPolicy, netPolicy, iamPolicy);

        int totalControls = policies.stream().mapToInt(SecurityPolicyDto::totalRules).sum();
        int passingControls = policies.stream().mapToInt(SecurityPolicyDto::passingRules).sum();
        int failingControls = policies.stream().mapToInt(SecurityPolicyDto::violatingRules).sum();
        int overallScore = totalControls > 0 ? (passingControls * 100) / totalControls : 100;

        return ResponseEntity.ok(new PoliciesOverviewResponseDto(
                overallScore,
                policies.size(),
                totalControls,
                passingControls,
                failingControls,
                policies
        ));
    }

    private SecurityPolicyDto buildPolicy(
            String id,
            String name,
            String desc,
            String category,
            String benchmark,
            List<String> targetRuleIds,
            List<SecurityRule> allRules,
            Map<String, Integer> violationsMap,
            boolean zeroResources) {

        List<PolicyRuleStatusDto> ruleStatuses = new ArrayList<>();
        int passing = 0;
        int violating = 0;

        for (String ruleId : targetRuleIds) {
            SecurityRule r = allRules.stream()
                    .filter(rule -> ruleId.equalsIgnoreCase(rule.getRuleId()))
                    .findFirst()
                    .orElse(null);

            String ruleName = r != null ? r.getName() : ruleId;
            String severity = r != null ? r.getSeverity() : "HIGH";
            String resType = r != null ? r.getResourceType() : "AWS";

            int violations = violationsMap.getOrDefault(ruleId, 0);
            boolean isPassing = zeroResources || violations == 0;

            if (isPassing) {
                passing++;
            } else {
                violating++;
            }

            ruleStatuses.add(new PolicyRuleStatusDto(
                    ruleId,
                    ruleName,
                    severity,
                    resType,
                    isPassing,
                    violations
            ));
        }

        int total = targetRuleIds.size();
        int compliance = total > 0 ? (passing * 100) / total : 100;

        return new SecurityPolicyDto(
                id,
                name,
                desc,
                category,
                benchmark,
                total,
                passing,
                violating,
                compliance,
                ruleStatuses
        );
    }
}
