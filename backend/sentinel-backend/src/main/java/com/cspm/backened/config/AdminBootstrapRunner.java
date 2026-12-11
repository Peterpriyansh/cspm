package com.cspm.backened.config;

import com.cspm.backened.Rules.SecurityRule;
import com.cspm.backened.Rules.SecurityRuleRepository;
import com.cspm.backened.audit.AuditLogService;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class AdminBootstrapRunner implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapRunner.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;
    private final SecurityRuleRepository securityRuleRepository;

    @Value("${app.bootstrap.admin.email:admin@cspm.com}")
    private String adminEmail;

    @Value("${app.bootstrap.admin.password:}")
    private String adminPassword;

    @Value("${app.bootstrap.admin.name:System Administrator}")
    private String adminName;

    public AdminBootstrapRunner(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            AuditLogService auditLogService,
            SecurityRuleRepository securityRuleRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditLogService = auditLogService;
        this.securityRuleRepository = securityRuleRepository;
    }

    @Override
    public void run(String... args) {
        bootstrapAdminUser();
        bootstrapSecurityRules();
    }

    private void bootstrapAdminUser() {
        if (userRepository.countByRole("ADMIN") == 0) {
            if (adminPassword == null || adminPassword.trim().isEmpty()) {
                log.warn("================================================================================");
                log.warn("SECURITY NOTICE: Database contains zero administrators.");
                log.warn("To securely bootstrap the initial administrator account, configure environment");
                log.warn("variables SENTINEL_BOOTSTRAP_ADMIN_EMAIL and SENTINEL_BOOTSTRAP_ADMIN_PASSWORD");
                log.warn("(minimum 10 characters) and restart the application.");
                log.warn("================================================================================");
                return;
            }

            if (adminPassword.trim().length() < 10) {
                log.error("SENTINEL_BOOTSTRAP_ADMIN_PASSWORD must be at least 10 characters for production security.");
                return;
            }

            String targetEmail = (adminEmail != null && !adminEmail.trim().isEmpty())
                    ? adminEmail.trim().toLowerCase()
                    : "admin@cspm.com";

            if (userRepository.existsByEmail(targetEmail)) {
                user existing = userRepository.findByEmail(targetEmail).get();
                existing.setRole("ADMIN");
                userRepository.save(existing);
                log.info("Promoted existing user '{}' to initial ADMIN role via bootstrap.", targetEmail);
            } else {
                user initialAdmin = new user();
                initialAdmin.setEmail(targetEmail);
                initialAdmin.setName(adminName != null ? adminName.trim() : "System Administrator");
                initialAdmin.setPassword(passwordEncoder.encode(adminPassword.trim()));
                initialAdmin.setRole("ADMIN");
                userRepository.save(initialAdmin);
                log.info("Initialized secure bootstrap ADMIN account: '{}'", targetEmail);
                try {
                    auditLogService.logAction(
                            "SYSTEM_BOOTSTRAP",
                            "Initialized initial administrator account (" + targetEmail + ") via secure bootstrap runner.",
                            initialAdmin
                    );
                } catch (Exception e) {
                    log.warn("Could not write bootstrap audit log: {}", e.getMessage());
                }
            }
        }
    }

    private void bootstrapSecurityRules() {
        if (securityRuleRepository.count() == 0) {
            log.info("Seeding baseline AWS security posture rules...");
            List<SecurityRule> rules = List.of(
                    createRule("CSPM-IAM-001", "IAM User Multi-Factor Authentication", "Ensures all IAM users have at least one active MFA device enabled.", "HIGH", "IAM_USER"),
                    createRule("CSPM-S3-001", "S3 Bucket Public Exposure Check", "Detects S3 buckets granting public access via bucket policy or public ACL grants.", "CRITICAL", "S3"),
                    createRule("CSPM-S3-002", "S3 Block Public Access Enforcement", "Verifies all 4 AWS S3 Block Public Access guardrails are fully enabled on buckets.", "HIGH", "S3"),
                    createRule("CSPM-S3-003", "S3 Server-Side Encryption at Rest", "Ensures Amazon S3 buckets enforce default server-side encryption (SSE-S3 or SSE-KMS).", "MEDIUM", "S3"),
                    createRule("CSPM-EC2-001", "EC2 Security Group SSH Port 22 Restriction", "Flags EC2 security groups with inbound TCP port 22 open to 0.0.0.0/0 or ::/0.", "CRITICAL", "SECURITY_GROUP"),
                    createRule("CSPM-EC2-002", "EC2 Security Group RDP Port 3389 Restriction", "Flags EC2 security groups with inbound TCP port 3389 (RDP) open to the public internet.", "CRITICAL", "SECURITY_GROUP"),
                    createRule("CSPM-CT-001", "CloudTrail Logging Active and Multi-Region", "Verifies CloudTrail trails are actively logging management events across all AWS regions.", "HIGH", "CLOUDTRAIL"),
                    createRule("CSPM-CT-002", "CloudTrail Missing Baseline Check", "Flags AWS accounts with zero configured CloudTrail trails.", "CRITICAL", "CLOUDTRAIL_CONFIG"),
                    createRule("CSPM-BAK-001", "EBS Volume Encryption & Backup Check", "Verifies Amazon EBS volumes are encrypted at rest and have snapshot recovery baselines.", "HIGH", "EBS_VOLUME")
            );
            securityRuleRepository.saveAll(rules);
            log.info("Baseline security rules successfully initialized ({} rules).", rules.size());
        }
    }

    private SecurityRule createRule(String id, String name, String desc, String severity, String type) {
        SecurityRule r = new SecurityRule();
        r.setRuleId(id);
        r.setName(name);
        r.setDescription(desc);
        r.setSeverity(severity);
        r.setResourceType(type);
        r.setEnabled(true);
        return r;
    }
}
