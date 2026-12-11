package com.cspm.backened.Rules;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface SecurityRuleRepository
        extends JpaRepository<SecurityRule, Long> {

    Optional<SecurityRule> findByRuleId(String ruleId);

    boolean existsByRuleId(String ruleId);
}