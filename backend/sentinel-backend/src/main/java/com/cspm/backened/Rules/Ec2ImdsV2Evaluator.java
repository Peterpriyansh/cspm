package com.cspm.backened.Rules;

import com.cspm.backened.cloud.CloudResource;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

@Component
public class Ec2ImdsV2Evaluator implements SecurityRuleEvaluator {

    private static final String RULE_ID = "CSPM-EC2-003";
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public String getRuleId() {
        return RULE_ID;
    }

    @Override
    public boolean evaluate(CloudResource resource) {
        return evaluateRule(resource).isViolated();
    }

    @Override
    public RuleEvaluationResult evaluateRule(CloudResource resource) {
        String type = resource.getResourceType();
        if (type == null || !type.equalsIgnoreCase("EC2")) {
            return RuleEvaluationResult.pass(RULE_ID);
        }

        String configuration = resource.getConfiguration();
        if (configuration == null || configuration.isBlank()) {
            return RuleEvaluationResult.pass(RULE_ID);
        }

        try {
            JsonNode root = objectMapper.readTree(configuration);

            String state = root.path("state").asText("running").toLowerCase();
            if ("terminated".equals(state)) {
                return RuleEvaluationResult.pass(RULE_ID);
            }

            String httpTokens = root.path("httpTokens").asText("optional");

            if ("required".equalsIgnoreCase(httpTokens)) {
                return RuleEvaluationResult.pass(RULE_ID);
            }

            Map<String, Object> evidence = new HashMap<>();
            evidence.put("instanceId", root.path("instanceId").asText(resource.getResourceId()));
            evidence.put("httpTokens", httpTokens);
            evidence.put("imdsVersion", "IMDSv1");
            evidence.put("risk", "SSRF vulnerability allows access to AWS credentials without token");

            return RuleEvaluationResult.violation(
                    RULE_ID,
                    "EC2 Instance IMDSv1 In Use (IMDSv2 Not Enforced)",
                    "Instance allows IMDSv1 tokenless metadata requests. Vulnerable to server-side request forgery (SSRF) and instance profile credential theft.",
                    "HIGH",
                    objectMapper.writeValueAsString(evidence),
                    "Enforce IMDSv2 tokens: aws ec2 modify-instance-metadata-options --instance-id "
                            + resource.getResourceId() + " --http-tokens required --http-endpoint enabled"
            );
        } catch (Exception e) {
            return RuleEvaluationResult.error(RULE_ID, "Failed to evaluate IMDSv2 configuration: " + e.getMessage());
        }
    }
}
