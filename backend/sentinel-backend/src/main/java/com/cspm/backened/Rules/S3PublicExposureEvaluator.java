package com.cspm.backened.Rules;

import com.cspm.backened.cloud.CloudResource;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

@Component
public class S3PublicExposureEvaluator implements SecurityRuleEvaluator {

    public static final String RULE_S3_PUBLIC = "CSPM-S3-001";
    public static final String RULE_S3_PAB_INCOMPLETE = "CSPM-S3-002";
    public static final String RULE_S3_UNENCRYPTED = "CSPM-S3-003";

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public boolean evaluate(CloudResource resource) {
        return evaluateRule(resource).isViolated();
    }

    @Override
    public RuleEvaluationResult evaluateRule(CloudResource resource) {
        String type = resource.getResourceType();
        if (type == null || !type.toUpperCase().contains("S3")) {
            return RuleEvaluationResult.pass(RULE_S3_PUBLIC);
        }

        String configuration = resource.getConfiguration();
        if (configuration == null || configuration.isBlank()) {
            return RuleEvaluationResult.pass(RULE_S3_PUBLIC);
        }

        try {
            JsonNode root = objectMapper.readTree(configuration);

            if (root.has("permissionDenied") && root.get("permissionDenied").asBoolean()) {
                String note = root.has("note") ? root.get("note").asText() : "Access denied reading S3 configuration";
                return RuleEvaluationResult.permissionDenied(RULE_S3_PUBLIC, "S3 Bucket Settings", note);
            }

            boolean blockPublicAcls = false;
            boolean ignorePublicAcls = false;
            boolean blockPublicPolicy = false;
            boolean restrictPublicBuckets = false;
            boolean pabConfigured = false;

            if (root.has("publicAccessBlock")) {
                JsonNode pab = root.get("publicAccessBlock");
                pabConfigured = true;
                blockPublicAcls = pab.has("blockPublicAcls") && pab.get("blockPublicAcls").asBoolean();
                ignorePublicAcls = pab.has("ignorePublicAcls") && pab.get("ignorePublicAcls").asBoolean();
                blockPublicPolicy = pab.has("blockPublicPolicy") && pab.get("blockPublicPolicy").asBoolean();
                restrictPublicBuckets = pab.has("restrictPublicBuckets") && pab.get("restrictPublicBuckets").asBoolean();
            }

            boolean policyIsPublic = root.has("policyIsPublic") && root.get("policyIsPublic").asBoolean();
            boolean aclIsPublic = root.has("aclIsPublic") && root.get("aclIsPublic").asBoolean();
            String bucketName = resource.getResourceName() != null ? resource.getResourceName() : resource.getResourceId();
            String region = resource.getRegion() != null ? resource.getRegion() : "global";

            // Check 1: Confirmed public accessibility via policy or ACL (CRITICAL)
            if (policyIsPublic || aclIsPublic) {
                Map<String, Object> evidence = new HashMap<>();
                evidence.put("bucketName", bucketName);
                evidence.put("region", region);
                evidence.put("policyIsPublic", policyIsPublic);
                evidence.put("aclIsPublic", aclIsPublic);
                evidence.put("publicAccessBlockConfigured", pabConfigured);
                evidence.put("blockPublicPolicy", blockPublicPolicy);
                evidence.put("blockPublicAcls", blockPublicAcls);
                evidence.put("riskAssessment", "Bucket has public statements in bucket policy or public grants in ACL");

                return RuleEvaluationResult.violation(
                        RULE_S3_PUBLIC,
                        "S3 Bucket Confirmed Publicly Accessible (Policy/ACL Exposure)",
                        String.format("Bucket '%s' grants public access to anyone on the internet via its policy or ACL.", bucketName),
                        "CRITICAL",
                        objectMapper.writeValueAsString(evidence),
                        "1. Open Amazon S3 Console > Buckets > " + bucketName + ".\n" +
                        "2. Navigate to Permissions tab.\n" +
                        "3. Edit Bucket Policy or Access Control List (ACL) to remove Principal '*' or Public grants.\n" +
                        "4. Enable S3 Block Public Access."
                );
            }

            // Check 2: Block Public Access Incomplete or Disabled (HIGH)
            boolean allPabEnabled = blockPublicAcls && ignorePublicAcls && blockPublicPolicy && restrictPublicBuckets;
            if (!allPabEnabled) {
                Map<String, Object> evidence = new HashMap<>();
                evidence.put("bucketName", bucketName);
                evidence.put("region", region);
                evidence.put("blockPublicAcls", blockPublicAcls);
                evidence.put("ignorePublicAcls", ignorePublicAcls);
                evidence.put("blockPublicPolicy", blockPublicPolicy);
                evidence.put("restrictPublicBuckets", restrictPublicBuckets);
                evidence.put("findingNote", "Bucket is not currently public, but lacks the 4 guardrail S3 Block Public Access protections.");

                return RuleEvaluationResult.violation(
                        RULE_S3_PAB_INCOMPLETE,
                        "S3 Bucket Block Public Access Incomplete or Disabled",
                        String.format("Bucket '%s' does not enforce all 4 S3 Block Public Access settings, risking accidental exposure.", bucketName),
                        "HIGH",
                        objectMapper.writeValueAsString(evidence),
                        "1. Open Amazon S3 Console > Buckets > " + bucketName + ".\n" +
                        "2. Under Permissions tab, click Edit for Block Public Access.\n" +
                        "3. Check 'Block all public access' and save changes."
                );
            }

            // Check 3: Default Server-Side Encryption (MEDIUM)
            boolean encryptionEnabled = root.has("encryptionEnabled") && root.get("encryptionEnabled").asBoolean();
            if (root.has("encryptionEnabled") && !encryptionEnabled) {
                Map<String, Object> evidence = new HashMap<>();
                evidence.put("bucketName", bucketName);
                evidence.put("encryptionEnabled", false);
                evidence.put("issue", "Default server-side encryption is not enabled on this S3 bucket");

                return RuleEvaluationResult.violation(
                        RULE_S3_UNENCRYPTED,
                        "S3 Bucket Default Server-Side Encryption Disabled",
                        String.format("Bucket '%s' does not have default server-side encryption enabled (SSE-S3 or SSE-KMS).", bucketName),
                        "MEDIUM",
                        objectMapper.writeValueAsString(evidence),
                        "1. Open Amazon S3 Console > Buckets > " + bucketName + " > Properties.\n" +
                        "2. Edit Default Encryption and enable SSE-S3 (Amazon S3 managed keys) or SSE-KMS."
                );
            }

            return RuleEvaluationResult.pass(RULE_S3_PUBLIC);

        } catch (Exception e) {
            return RuleEvaluationResult.error(RULE_S3_PUBLIC, "Failed to evaluate S3 configuration: " + e.getMessage());
        }
    }

    @Override
    public String getRuleId() {
        return RULE_S3_PUBLIC;
    }
}
