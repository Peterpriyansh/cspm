package com.cspm.backened.Rules;

import com.cspm.backened.cloud.CloudResource;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

@Component
public class EbsBackupEvaluator implements SecurityRuleEvaluator {

    public static final String RULE_ID = "CSPM-BAK-001";
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public boolean evaluate(CloudResource resource) {
        return evaluateRule(resource).isViolated();
    }

    @Override
    public RuleEvaluationResult evaluateRule(CloudResource resource) {
        String type = resource.getResourceType();
        if (type == null) {
            return RuleEvaluationResult.pass(RULE_ID);
        }

        String upperType = type.toUpperCase();
        if (!upperType.contains("EBS") && !upperType.contains("VOLUME")) {
            return RuleEvaluationResult.pass(RULE_ID);
        }

        String configuration = resource.getConfiguration();
        if (configuration == null || configuration.isBlank()) {
            return RuleEvaluationResult.pass(RULE_ID);
        }

        try {
            JsonNode root = objectMapper.readTree(configuration);

            if (root.has("permissionDenied") && root.get("permissionDenied").asBoolean()) {
                return RuleEvaluationResult.permissionDenied(RULE_ID, "EC2 Volumes / Backup", root.path("note").asText("Access denied"));
            }

            boolean encrypted = root.path("encrypted").asBoolean(true);
            boolean hasSnapshot = root.has("snapshotId") && !root.path("snapshotId").asText().isBlank();
            boolean backupProtected = root.path("backupProtected").asBoolean(hasSnapshot);

            String volumeId = resource.getResourceName() != null ? resource.getResourceName() : resource.getResourceId();

            if (!encrypted || !backupProtected) {
                Map<String, Object> evidence = new HashMap<>();
                evidence.put("volumeId", volumeId);
                evidence.put("encrypted", encrypted);
                evidence.put("hasSnapshot", hasSnapshot);
                evidence.put("sizeGb", root.path("sizeGb").asInt(0));
                evidence.put("volumeType", root.path("volumeType").asText("gp3"));

                StringBuilder desc = new StringBuilder("EBS Volume '").append(volumeId).append("' has posture risks: ");
                if (!encrypted) desc.append("Encryption is disabled at rest. ");
                if (!backupProtected) desc.append("No recovery point or snapshot baseline detected. ");

                return RuleEvaluationResult.violation(
                        RULE_ID,
                        "EBS Volume Unencrypted or Lacks Automated Backup",
                        desc.toString().trim(),
                        !encrypted ? "HIGH" : "MEDIUM",
                        objectMapper.writeValueAsString(evidence),
                        "1. Open EC2 Console > Elastic Block Store > Volumes.\n" +
                        "2. Select " + volumeId + " and enable default EBS encryption for the account/region.\n" +
                        "3. Configure AWS Backup or Amazon Data Lifecycle Manager (DLM) to create daily snapshot recovery points."
                );
            }

        } catch (Exception e) {
            return RuleEvaluationResult.error(RULE_ID, "Failed to evaluate EBS Volume posture: " + e.getMessage());
        }

        return RuleEvaluationResult.pass(RULE_ID);
    }

    @Override
    public String getRuleId() {
        return RULE_ID;
    }
}
