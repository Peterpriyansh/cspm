package com.cspm.backened.Rules;

import com.cspm.backened.cloud.CloudResource;

public interface SecurityRuleEvaluator {

    boolean evaluate(CloudResource resource);

    default RuleEvaluationResult evaluateRule(CloudResource resource) {
        boolean violated = evaluate(resource);
        if (!violated) {
            return RuleEvaluationResult.pass(getRuleId());
        }
        return RuleEvaluationResult.violation(
            getRuleId(),
            "Security rule violation: " + getRuleId(),
            "Resource violates rule " + getRuleId(),
            "HIGH",
            "Resource configuration matches violation criteria.",
            "Inspect resource configuration and apply safe remediation."
        );
    }

    String getRuleId();
}