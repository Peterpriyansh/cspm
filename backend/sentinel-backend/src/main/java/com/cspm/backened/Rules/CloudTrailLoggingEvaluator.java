package com.cspm.backened.Rules;

import com.cspm.backened.cloud.CloudResource;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

@Component
public class CloudTrailLoggingEvaluator implements SecurityRuleEvaluator {

    public static final String RULE_CT_LOGGING = "CSPM-CT-001";
    public static final String RULE_CT_MISSING = "CSPM-CT-002";

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public boolean evaluate(CloudResource resource) {
        return evaluateRule(resource).isViolated();
    }

    @Override
    public RuleEvaluationResult evaluateRule(CloudResource resource) {
        String type = resource.getResourceType();
        if (type == null) {
            return RuleEvaluationResult.pass(RULE_CT_LOGGING);
        }

        String upperType = type.toUpperCase();
        if (!upperType.contains("CLOUDTRAIL") && !upperType.contains("TRAIL")) {
            return RuleEvaluationResult.pass(RULE_CT_LOGGING);
        }

        String configuration = resource.getConfiguration();
        if (configuration == null || configuration.isBlank()) {
            return RuleEvaluationResult.pass(RULE_CT_LOGGING);
        }

        try {
            JsonNode root = objectMapper.readTree(configuration);

            if (root.has("permissionDenied") && root.get("permissionDenied").asBoolean()) {
                return RuleEvaluationResult.permissionDenied(RULE_CT_LOGGING, "AWS CloudTrail", root.path("note").asText("Access denied"));
            }

            // Check 1: Missing CloudTrail entirely in the account (CRITICAL)
            if (root.has("trailsCount") && root.get("trailsCount").asInt() == 0) {
                Map<String, Object> evidence = new HashMap<>();
                evidence.put("accountId", root.path("accountId").asText(resource.getResourceId()));
                evidence.put("trailsFound", 0);
                evidence.put("issue", "No CloudTrail trails configured in this AWS account");

                return RuleEvaluationResult.violation(
                        RULE_CT_MISSING,
                        "AWS CloudTrail Not Configured in Account",
                        "No CloudTrail trails are configured in the AWS account. API activity and security events are not being audited.",
                        "CRITICAL",
                        objectMapper.writeValueAsString(evidence),
                        "1. Open AWS CloudTrail Console > Trails > Create trail.\n" +
                        "2. Create a multi-region trail logging management events to a secure S3 bucket with KMS encryption.\n" +
                        "3. Enable CloudWatch Logs integration for real-time alerting."
                );
            }

            // Check 2: Trail exists but logging is stopped (HIGH)
            boolean isLogging = true;
            if (root.has("isLogging")) {
                isLogging = root.get("isLogging").asBoolean();
            } else if (root.has("logging")) {
                isLogging = root.get("logging").asBoolean();
            }

            boolean isMultiRegion = true;
            if (root.has("isMultiRegionTrail")) {
                isMultiRegion = root.get("isMultiRegionTrail").asBoolean();
            }

            String trailName = resource.getResourceName() != null ? resource.getResourceName() : resource.getResourceId();

            if (!isLogging) {
                Map<String, Object> evidence = new HashMap<>();
                evidence.put("trailName", trailName);
                evidence.put("isLogging", false);
                evidence.put("status", "LOGGING_STOPPED");

                return RuleEvaluationResult.violation(
                        RULE_CT_LOGGING,
                        "CloudTrail Trail Stopped / Not Logging Management Events",
                        String.format("CloudTrail trail '%s' exists but logging is stopped. AWS API mutations are not recorded.", trailName),
                        "HIGH",
                        objectMapper.writeValueAsString(evidence),
                        "1. Open AWS CloudTrail Console > Trails > " + trailName + ".\n" +
                        "2. Click 'Start Logging' to resume capturing audit events.\n" +
                        "3. Verify that S3 delivery permissions are valid."
                );
            }

            if (!isMultiRegion) {
                Map<String, Object> evidence = new HashMap<>();
                evidence.put("trailName", trailName);
                evidence.put("isLogging", true);
                evidence.put("isMultiRegion", false);
                evidence.put("status", "SINGLE_REGION_ONLY");

                return RuleEvaluationResult.violation(
                        RULE_CT_LOGGING,
                        "CloudTrail Trail Does Not Record All AWS Regions",
                        String.format("CloudTrail trail '%s' is configured for a single region only, leaving other regions unmonitored.", trailName),
                        "MEDIUM",
                        objectMapper.writeValueAsString(evidence),
                        "1. Open AWS CloudTrail Console > Trails > " + trailName + ".\n" +
                        "2. Edit Trail settings and enable 'Apply trail to all regions'."
                );
            }

        } catch (Exception e) {
            return RuleEvaluationResult.error(RULE_CT_LOGGING, "Failed to evaluate CloudTrail configuration: " + e.getMessage());
        }

        return RuleEvaluationResult.pass(RULE_CT_LOGGING);
    }

    @Override
    public String getRuleId() {
        return RULE_CT_LOGGING;
    }
}
