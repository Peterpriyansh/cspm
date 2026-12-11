package com.cspm.backened.Rules;

import com.cspm.backened.cloud.CloudResource;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

@Component
public class S3VersioningEvaluator implements SecurityRuleEvaluator {

    private static final String RULE_ID = "CSPM-S3-004";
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
        if (type == null || !type.equalsIgnoreCase("S3")) {
            return RuleEvaluationResult.pass(RULE_ID);
        }

        String configuration = resource.getConfiguration();
        if (configuration == null || configuration.isBlank()) {
            return RuleEvaluationResult.pass(RULE_ID);
        }

        try {
            JsonNode root = objectMapper.readTree(configuration);

            if (root.path("permissionDenied").asBoolean(false)) {
                return RuleEvaluationResult.permissionDenied(RULE_ID, "S3 Bucket", "Access denied querying S3 configuration");
            }

            boolean versioningEnabled = root.path("versioningEnabled").asBoolean(false);
            if (versioningEnabled) {
                return RuleEvaluationResult.pass(RULE_ID);
            }

            Map<String, Object> evidence = new HashMap<>();
            evidence.put("bucketName", root.path("bucketName").asText(resource.getResourceName()));
            evidence.put("versioningStatus", root.path("versioningStatus").asText("Suspended/Disabled"));
            evidence.put("risk", "Accidental deletion or ransomware overwrite cannot be reverted.");

            return RuleEvaluationResult.violation(
                    RULE_ID,
                    "S3 Bucket Versioning Suspended or Disabled",
                    "S3 bucket does not have object versioning enabled. Deletions or updates permanently overwrite data without rollback protection.",
                    "MEDIUM",
                    objectMapper.writeValueAsString(evidence),
                    "Enable versioning: aws s3api put-bucket-versioning --bucket "
                            + resource.getResourceName() + " --versioning-configuration Status=Enabled"
            );
        } catch (Exception e) {
            return RuleEvaluationResult.error(RULE_ID, "Failed to evaluate S3 versioning: " + e.getMessage());
        }
    }
}
