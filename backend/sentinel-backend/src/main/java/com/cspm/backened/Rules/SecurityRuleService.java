package com.cspm.backened.Rules;

import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class SecurityRuleService {

    private final SecurityRuleRepository securityRuleRepository;

    public SecurityRuleService(
            SecurityRuleRepository securityRuleRepository) {

        this.securityRuleRepository = securityRuleRepository;
    }

    public SecurityRule createRule(
            String ruleId,
            String name,
            String description,
            String severity,
            String resourceType) {

        String normalizedRuleId =
                ruleId.trim().toUpperCase();

        if (securityRuleRepository
                .existsByRuleId(normalizedRuleId)) {

            throw new RuntimeException(
                    "Rule ID already exists"
            );
        }

        SecurityRule rule = new SecurityRule();

        rule.setRuleId(normalizedRuleId);
        rule.setName(name.trim());
        rule.setDescription(description.trim());
        rule.setSeverity(severity.trim().toUpperCase());
        rule.setResourceType(resourceType.trim().toUpperCase());
        rule.setEnabled(true);

        return securityRuleRepository.save(rule);
    }

    public List<SecurityRule> getAllRules() {
        return securityRuleRepository.findAll();
    }

    public SecurityRule getRule(String ruleId) {

        String normalizedRuleId =
                ruleId.trim().toUpperCase();

        return securityRuleRepository
                .findByRuleId(normalizedRuleId)
                .orElseThrow(() ->
                        new RuntimeException(
                                "Security rule not found"
                        ));
    }
}