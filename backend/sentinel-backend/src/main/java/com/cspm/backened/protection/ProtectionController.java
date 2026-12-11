package com.cspm.backened.protection;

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
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/protection")
public class ProtectionController {

    private final FindingRepository findingRepository;
    private final CloudResourceRepository cloudResourceRepository;
    private final CloudAccountRepository cloudAccountRepository;
    private final CloudAccountService cloudAccountService;

    public ProtectionController(
            FindingRepository findingRepository,
            CloudResourceRepository cloudResourceRepository,
            CloudAccountRepository cloudAccountRepository,
            CloudAccountService cloudAccountService) {
        this.findingRepository = findingRepository;
        this.cloudResourceRepository = cloudResourceRepository;
        this.cloudAccountRepository = cloudAccountRepository;
        this.cloudAccountService = cloudAccountService;
    }

    public record MetricDto(String label, Object value, String hint) {}
    public record ChartItemDto(String name, int value) {}
    public record ProtectionRowDto(
            String resource,
            String category,
            String issue,
            String severity,
            String account,
            String region
    ) {}

    public record ProtectionPayloadDto(
            String title,
            String question,
            String chartTitle,
            List<MetricDto> metrics,
            List<ChartItemDto> chart,
            List<ProtectionRowDto> rows
    ) {}

    public ResponseEntity<?> getProtection(String category, Authentication authentication) {
        return getProtection(category, null, authentication);
    }

    @GetMapping("/{category}")
    public ResponseEntity<?> getProtection(
            @PathVariable String category,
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

        String cat = category.toLowerCase().trim();

        if ("identity".equals(cat)) {
            return ResponseEntity.ok(buildIdentityProtection(resources, findings));
        } else if ("data-security".equals(cat) || "data".equals(cat)) {
            return ResponseEntity.ok(buildDataProtection(resources, findings));
        } else if ("network-security".equals(cat) || "network".equals(cat)) {
            return ResponseEntity.ok(buildNetworkProtection(resources, findings));
        } else if ("compute-security".equals(cat) || "compute".equals(cat)) {
            return ResponseEntity.ok(buildComputeProtection(resources, findings));
        } else if ("logging".equals(cat)) {
            return ResponseEntity.ok(buildLoggingProtection(resources, findings));
        } else if ("backup".equals(cat)) {
            return ResponseEntity.ok(buildBackupProtection(resources, findings));
        } else if ("encryption".equals(cat)) {
            return ResponseEntity.ok(buildEncryptionProtection(resources, findings));
        } else if ("application-security".equals(cat)) {
            return ResponseEntity.ok(buildAppSecProtection(resources, findings));
        }

        return ResponseEntity.ok(buildEmptyScopeNotice(category));
    }

    private ProtectionPayloadDto buildIdentityProtection(List<CloudResource> resources, List<Finding> findings) {
        List<CloudResource> iamUsers = resources.stream()
                .filter(r -> "AWS::IAM::User".equalsIgnoreCase(r.getResourceType()))
                .toList();
        List<Finding> iamFindings = findings.stream()
                .filter(f -> f.getRuleId() != null && f.getRuleId().startsWith("CSPM-IAM-"))
                .toList();
        List<Finding> openFindings = iamFindings.stream()
                .filter(f -> !"RESOLVED".equalsIgnoreCase(f.getStatus()))
                .toList();

        long usersWithoutMfa = openFindings.stream().filter(f -> "CSPM-IAM-001".equals(f.getRuleId())).count();
        int totalUsers = iamUsers.size();
        String mfaCompliance = totalUsers > 0
                ? Math.max(0, 100 - (int)((usersWithoutMfa * 100) / totalUsers)) + "%"
                : "N/A";

        List<MetricDto> metrics = List.of(
                new MetricDto("IAM Users Discovered", totalUsers, "Discovered via live IAM API"),
                new MetricDto("Active IAM Violations", openFindings.size(), "Unresolved findings"),
                new MetricDto("Missing MFA", usersWithoutMfa, "CSPM-IAM-001 violations"),
                new MetricDto("MFA Enforcement", mfaCompliance, "Users with MFA active")
        );

        List<ChartItemDto> chart = buildSeverityChart(openFindings);
        List<ProtectionRowDto> rows = openFindings.stream().map(f -> toRow(f, "IAM")).toList();

        return new ProtectionPayloadDto(
                "Identity & Access Management (IAM) Protection",
                "Are IAM users protected with Multi-Factor Authentication and least-privilege security?",
                "IAM Violations by Severity",
                metrics,
                chart,
                rows
        );
    }

    private ProtectionPayloadDto buildDataProtection(List<CloudResource> resources, List<Finding> findings) {
        List<CloudResource> s3Buckets = resources.stream()
                .filter(r -> "AWS::S3::Bucket".equalsIgnoreCase(r.getResourceType()))
                .toList();
        List<Finding> s3Findings = findings.stream()
                .filter(f -> f.getRuleId() != null && f.getRuleId().startsWith("CSPM-S3-"))
                .toList();
        List<Finding> openFindings = s3Findings.stream()
                .filter(f -> !"RESOLVED".equalsIgnoreCase(f.getStatus()))
                .toList();

        long publicBuckets = openFindings.stream().filter(f -> "CSPM-S3-001".equals(f.getRuleId())).count();
        long incompleteBpa = openFindings.stream().filter(f -> "CSPM-S3-002".equals(f.getRuleId())).count();
        long unencrypted = openFindings.stream().filter(f -> "CSPM-S3-003".equals(f.getRuleId())).count();

        List<MetricDto> metrics = List.of(
                new MetricDto("S3 Buckets Discovered", s3Buckets.size(), "Discovered via Amazon S3 API"),
                new MetricDto("Publicly Exposed", publicBuckets, "CSPM-S3-001 confirmed public"),
                new MetricDto("Incomplete BPA", incompleteBpa, "CSPM-S3-002 Block Public Access"),
                new MetricDto("Missing Encryption", unencrypted, "CSPM-S3-003 no default KMS/SSE")
        );

        List<ChartItemDto> chart = buildSeverityChart(openFindings);
        List<ProtectionRowDto> rows = openFindings.stream().map(f -> toRow(f, "S3")).toList();

        return new ProtectionPayloadDto(
                "Data & Object Storage (S3) Security",
                "Are Amazon S3 buckets protected against public access and unencrypted data at rest?",
                "Storage Security Violations by Severity",
                metrics,
                chart,
                rows
        );
    }

    private ProtectionPayloadDto buildNetworkProtection(List<CloudResource> resources, List<Finding> findings) {
        List<CloudResource> securityGroups = resources.stream()
                .filter(r -> "AWS::EC2::SecurityGroup".equalsIgnoreCase(r.getResourceType()))
                .toList();
        List<Finding> netFindings = findings.stream()
                .filter(f -> f.getRuleId() != null && f.getRuleId().startsWith("CSPM-EC2-"))
                .toList();
        List<Finding> openFindings = netFindings.stream()
                .filter(f -> !"RESOLVED".equalsIgnoreCase(f.getStatus()))
                .toList();

        long openSsh = openFindings.stream().filter(f -> "CSPM-EC2-001".equals(f.getRuleId())).count();
        long openRdp = openFindings.stream().filter(f -> "CSPM-EC2-002".equals(f.getRuleId())).count();

        List<MetricDto> metrics = List.of(
                new MetricDto("Security Groups", securityGroups.size(), "Discovered via Amazon EC2 API"),
                new MetricDto("SSH (Port 22) Open to 0.0.0.0/0", openSsh, "CSPM-EC2-001 critical ingress"),
                new MetricDto("RDP (Port 3389) Open to 0.0.0.0/0", openRdp, "CSPM-EC2-002 critical ingress"),
                new MetricDto("Total Network Violations", openFindings.size(), "Unrestricted ingress rules")
        );

        List<ChartItemDto> chart = buildSeverityChart(openFindings);
        List<ProtectionRowDto> rows = openFindings.stream().map(f -> toRow(f, "Network")).toList();

        return new ProtectionPayloadDto(
                "Network & Security Group Protection",
                "Are security group virtual firewalls restricting administrative ingress from 0.0.0.0/0?",
                "Network Violations by Severity",
                metrics,
                chart,
                rows
        );
    }

    private ProtectionPayloadDto buildComputeProtection(List<CloudResource> resources, List<Finding> findings) {
        List<CloudResource> instances = resources.stream()
                .filter(r -> "AWS::EC2::Instance".equalsIgnoreCase(r.getResourceType()))
                .toList();
        List<CloudResource> securityGroups = resources.stream()
                .filter(r -> "AWS::EC2::SecurityGroup".equalsIgnoreCase(r.getResourceType()))
                .toList();
        List<Finding> netFindings = findings.stream()
                .filter(f -> f.getRuleId() != null && f.getRuleId().startsWith("CSPM-EC2-"))
                .toList();
        List<Finding> openFindings = netFindings.stream()
                .filter(f -> !"RESOLVED".equalsIgnoreCase(f.getStatus()))
                .toList();

        List<MetricDto> metrics = List.of(
                new MetricDto("EC2 Instances", instances.size(), "Live virtual machines"),
                new MetricDto("Security Groups", securityGroups.size(), "Associated virtual firewalls"),
                new MetricDto("Exposed Ports Open", openFindings.size(), "Open management ports"),
                new MetricDto("Status", openFindings.isEmpty() ? "Secure" : "Action Required", "Based on active findings")
        );

        List<ChartItemDto> chart = buildSeverityChart(openFindings);
        List<ProtectionRowDto> rows = openFindings.stream().map(f -> toRow(f, "Compute")).toList();

        return new ProtectionPayloadDto(
                "Compute (EC2) Infrastructure Protection",
                "Are EC2 instances and network interfaces protected by hardened firewall rules?",
                "Compute Issues by Severity",
                metrics,
                chart,
                rows
        );
    }

    private ProtectionPayloadDto buildLoggingProtection(List<CloudResource> resources, List<Finding> findings) {
        List<CloudResource> trails = resources.stream()
                .filter(r -> "AWS::CloudTrail::Trail".equalsIgnoreCase(r.getResourceType()))
                .toList();
        List<Finding> ctFindings = findings.stream()
                .filter(f -> f.getRuleId() != null && f.getRuleId().startsWith("CSPM-CT-"))
                .toList();
        List<Finding> openFindings = ctFindings.stream()
                .filter(f -> !"RESOLVED".equalsIgnoreCase(f.getStatus()))
                .toList();

        long stoppedTrails = openFindings.stream().filter(f -> "CSPM-CT-001".equals(f.getRuleId())).count();
        long missingTrails = openFindings.stream().filter(f -> "CSPM-CT-002".equals(f.getRuleId())).count();

        List<MetricDto> metrics = List.of(
                new MetricDto("Discovered CloudTrails", trails.size(), "Configured trails"),
                new MetricDto("Logging Stopped / Non-Global", stoppedTrails, "CSPM-CT-001 findings"),
                new MetricDto("Missing CloudTrail", missingTrails, "CSPM-CT-002 account without trails"),
                new MetricDto("Free Audit Trail / SIEM", "Wazuh OSS / Falco Ready", "Free 90-day AWS logs + Wazuh analysis")
        );

        List<ChartItemDto> chart = buildSeverityChart(openFindings);
        List<ProtectionRowDto> rows = openFindings.stream().map(f -> toRow(f, "Logging")).toList();

        return new ProtectionPayloadDto(
                "Logging, Audit Trail & SIEM Protection",
                "Is AWS CloudTrail actively recording multi-region management API calls, with Wazuh / Falco open-source SIEM log analysis?",
                "Audit Logging Issues by Severity",
                metrics,
                chart,
                rows
        );
    }

    private ProtectionPayloadDto buildBackupProtection(List<CloudResource> resources, List<Finding> findings) {
        List<CloudResource> volumes = resources.stream()
                .filter(r -> "AWS::EC2::Volume".equalsIgnoreCase(r.getResourceType()))
                .toList();
        List<Finding> bakFindings = findings.stream()
                .filter(f -> f.getRuleId() != null && (f.getRuleId().startsWith("CSPM-BAK-") || "CSPM-BAK-001".equals(f.getRuleId())))
                .toList();
        List<Finding> openFindings = bakFindings.stream()
                .filter(f -> !"RESOLVED".equalsIgnoreCase(f.getStatus()))
                .toList();

        List<MetricDto> metrics = List.of(
                new MetricDto("EBS Storage Volumes", volumes.size(), "Discovered virtual block devices"),
                new MetricDto("Unencrypted / Missing Backups", openFindings.size(), "CSPM-BAK-001 findings"),
                new MetricDto("Encrypted Volumes", Math.max(0, volumes.size() - openFindings.size()), "Protected with AWS KMS"),
                new MetricDto("Data Protection Posture", openFindings.isEmpty() && !volumes.isEmpty() ? "Compliant" : (volumes.isEmpty() ? "N/A" : "Attention Required"), "Storage resiliency")
        );

        List<ChartItemDto> chart = buildSeverityChart(openFindings);
        List<ProtectionRowDto> rows = openFindings.stream().map(f -> toRow(f, "Backup")).toList();

        return new ProtectionPayloadDto(
                "Backup & Storage Resilience Protection",
                "Are persistent EBS block storage volumes encrypted and protected by snapshot backup plans?",
                "Backup & Storage Issues by Severity",
                metrics,
                chart,
                rows
        );
    }

    private ProtectionPayloadDto buildEncryptionProtection(List<CloudResource> resources, List<Finding> findings) {
        List<Finding> encFindings = findings.stream()
                .filter(f -> "CSPM-S3-003".equals(f.getRuleId()) || "CSPM-BAK-001".equals(f.getRuleId()))
                .toList();
        List<Finding> openFindings = encFindings.stream()
                .filter(f -> !"RESOLVED".equalsIgnoreCase(f.getStatus()))
                .toList();

        long unencS3 = openFindings.stream().filter(f -> "CSPM-S3-003".equals(f.getRuleId())).count();
        long unencEbs = openFindings.stream().filter(f -> "CSPM-BAK-001".equals(f.getRuleId())).count();

        List<MetricDto> metrics = List.of(
                new MetricDto("S3 Buckets Without Encryption", unencS3, "CSPM-S3-003"),
                new MetricDto("EBS Volumes Without KMS", unencEbs, "CSPM-BAK-001"),
                new MetricDto("Total Encryption Gaps", openFindings.size(), "Unencrypted cloud data at rest"),
                new MetricDto("Cryptography Posture", openFindings.isEmpty() ? "Secured" : "Gaps Identified", "KMS / SSE status")
        );

        List<ChartItemDto> chart = buildSeverityChart(openFindings);
        List<ProtectionRowDto> rows = openFindings.stream().map(f -> toRow(f, "Encryption")).toList();

        return new ProtectionPayloadDto(
                "Cryptographic Protection & Data at Rest",
                "Is cryptographic encryption (AWS KMS / SSE) enforced for all storage volumes and object buckets?",
                "Encryption Violations by Severity",
                metrics,
                chart,
                rows
        );
    }

    private ProtectionPayloadDto buildAppSecProtection(List<CloudResource> resources, List<Finding> findings) {
        List<CloudResource> computeAndSg = resources.stream()
                .filter(r -> "AWS::EC2::Instance".equalsIgnoreCase(r.getResourceType())
                        || "AWS::EC2::SecurityGroup".equalsIgnoreCase(r.getResourceType()))
                .toList();

        List<Finding> ingressFindings = findings.stream()
                .filter(f -> f.getRuleId() != null && (
                        f.getRuleId().startsWith("CSPM-EC2-") ||
                        f.getRuleId().startsWith("CSPM-S3-001") ||
                        f.getRuleId().startsWith("CSPM-S3-002")
                ))
                .filter(f -> !"RESOLVED".equalsIgnoreCase(f.getStatus()))
                .toList();

        long openIngressPorts = ingressFindings.stream()
                .filter(f -> "CSPM-EC2-001".equals(f.getRuleId()) || "CSPM-EC2-002".equals(f.getRuleId()))
                .count();

        List<MetricDto> metrics = List.of(
                new MetricDto("Discovered Ingress Assets", computeAndSg.size(), "Compute instances & security groups"),
                new MetricDto("Direct Ingress Exposure", openIngressPorts, "Open 0.0.0.0/0 ports without WAF filter"),
                new MetricDto("Recommended Free WAF", "BunkerWeb / Kong + Coraza", "100% Free OWASP CRS v4 protection"),
                new MetricDto("AppSec Posture", openIngressPorts > 0 ? "Hardening Required" : "Hardened", "Perimeter security score")
        );

        List<ChartItemDto> chart = buildSeverityChart(ingressFindings);

        List<ProtectionRowDto> rows = new ArrayList<>();
        for (Finding f : ingressFindings) {
            rows.add(toRow(f, "AppSec / Ingress"));
        }

        if (rows.isEmpty()) {
            for (CloudResource res : computeAndSg) {
                String accName = (res.getCloudAccount() != null && res.getCloudAccount().getAccountName() != null)
                        ? res.getCloudAccount().getAccountName()
                        : "AWS";
                rows.add(new ProtectionRowDto(
                        res.getResourceName(),
                        "AppSec / Architecture",
                        "Compute asset deployed. Recommended: Shield with BunkerWeb (Docker) or Cloudflare Free WAF for OWASP Top 10 protection.",
                        "LOW",
                        accName,
                        res.getRegion() != null ? res.getRegion() : "global"
                ));
            }
        }

        return new ProtectionPayloadDto(
                "Application Security (WAF, Reverse Proxy & API Gateway)",
                "Continuous security analysis for web application ingress, reverse proxies, and open-source WAF alternatives (BunkerWeb, Kong OSS, Cloudflare Free).",
                "AppSec Ingress Exposure by Severity",
                metrics,
                chart,
                rows
        );
    }

    private ProtectionPayloadDto buildEmptyScopeNotice(String cat) {
        return new ProtectionPayloadDto(
                cat.toUpperCase() + " Protection",
                "Scope Notice: The requested section is not supported in the current version of Sentinel CSPM.",
                "Supported Scope",
                List.of(new MetricDto("Status", "Out of Scope", "Check documentation for supported rules")),
                List.of(),
                List.of()
        );
    }

    private List<ChartItemDto> buildSeverityChart(List<Finding> findings) {
        long crit = findings.stream().filter(f -> "CRITICAL".equalsIgnoreCase(f.getSeverity())).count();
        long high = findings.stream().filter(f -> "HIGH".equalsIgnoreCase(f.getSeverity())).count();
        long med = findings.stream().filter(f -> "MEDIUM".equalsIgnoreCase(f.getSeverity())).count();
        long low = findings.stream().filter(f -> "LOW".equalsIgnoreCase(f.getSeverity())).count();

        return List.of(
                new ChartItemDto("Critical", (int) crit),
                new ChartItemDto("High", (int) high),
                new ChartItemDto("Medium", (int) med),
                new ChartItemDto("Low", (int) low)
        );
    }

    private ProtectionRowDto toRow(Finding f, String defaultCategory) {
        String resName = f.getCloudResource() != null ? f.getCloudResource().getResourceName() : "Unknown Resource";
        String region = f.getCloudResource() != null ? f.getCloudResource().getRegion() : "global";
        String accName = (f.getCloudResource() != null && f.getCloudResource().getCloudAccount() != null)
                ? f.getCloudResource().getCloudAccount().getAccountName()
                : "AWS";

        return new ProtectionRowDto(
                resName,
                defaultCategory,
                f.getTitle(),
                f.getSeverity(),
                accName,
                region != null ? region : "global"
        );
    }
}
