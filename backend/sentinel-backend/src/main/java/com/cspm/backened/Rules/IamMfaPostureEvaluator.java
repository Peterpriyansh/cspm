package com.cspm.backened.Rules;

import com.cspm.backened.cloud.CloudResource;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

@Component
public class IamMfaPostureEvaluator implements SecurityRuleEvaluator {

    private static final String RULE_ID = "CSPM-IAM-001";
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
        if (!upperType.contains("IAM") && !upperType.contains("USER")) {
            return RuleEvaluationResult.pass(RULE_ID);
        }

        String configuration = resource.getConfiguration();
        if (configuration == null || configuration.isBlank()) {
            return RuleEvaluationResult.pass(RULE_ID);
        }

        try {
            JsonNode root = objectMapper.readTree(configuration);

            if (root.has("permissionDenied") && root.get("permissionDenied").asBoolean()) {
                return RuleEvaluationResult.permissionDenied(RULE_ID, "AWS IAM Users/MFA", root.path("note").asText("Access denied"));
            }

            boolean mfaActive = true;
            if (root.has("mfaActive")) {
                mfaActive = root.get("mfaActive").asBoolean();
            } else if (root.has("mfaEnabled")) {
                mfaActive = root.get("mfaEnabled").asBoolean();
            } else if (root.has("mfaDevicesCount")) {
                mfaActive = root.get("mfaDevicesCount").asInt() > 0;
            }

            if (!mfaActive) {
                String userName = resource.getResourceName() != null ? resource.getResourceName() : resource.getResourceId();
                Map<String, Object> evidence = new HashMap<>();
                evidence.put("userName", userName);
                evidence.put("arn", root.path("arn").asText(resource.getResourceId()));
                evidence.put("mfaActive", false);
                evidence.put("mfaDevicesCount", root.path("mfaDevicesCount").asInt(0));
                evidence.put("risk", "Account compromises can occur via password spray or credential leak without MFA protection");

                return RuleEvaluationResult.violation(
                        RULE_ID,
                        "IAM User Missing Multi-Factor Authentication (MFA)",
                        String.format("IAM user '%s' does not have an active multi-factor authentication (MFA) device enabled.", userName),
                        "HIGH",
                        objectMapper.writeValueAsString(evidence),
                        "1. Open AWS IAM Console > Users > " + userName + ".\n" +
                        "2. Select Security credentials tab.\n" +
                        "3. Under Multi-factor authentication (MFA), click Assign MFA device.\n" +
                        "4. Set up an authenticator app (TOTP) or FIDO2 hardware security key."
                );
            }

        } catch (Exception e) {
            return RuleEvaluationResult.error(RULE_ID, "Failed to evaluate IAM MFA configuration: " + e.getMessage());
        }

        return RuleEvaluationResult.pass(RULE_ID);
    }

    @Override
    public String getRuleId() {
        return RULE_ID;
    }
}
