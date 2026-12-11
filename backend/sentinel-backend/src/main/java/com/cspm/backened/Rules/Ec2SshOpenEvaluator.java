package com.cspm.backened.Rules;

import com.cspm.backened.cloud.CloudResource;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

@Component
public class Ec2SshOpenEvaluator implements SecurityRuleEvaluator {

    private static final String RULE_ID = "CSPM-EC2-001";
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
        if (!upperType.contains("EC2") && !upperType.contains("SECURITY_GROUP")) {
            return RuleEvaluationResult.pass(RULE_ID);
        }

        String configuration = resource.getConfiguration();
        if (configuration == null || configuration.isBlank()) {
            return RuleEvaluationResult.pass(RULE_ID);
        }

        try {
            JsonNode root = objectMapper.readTree(configuration);

            if (root.has("permissionDenied") && root.get("permissionDenied").asBoolean()) {
                return RuleEvaluationResult.permissionDenied(RULE_ID, "EC2 Security Groups", root.path("note").asText("Access denied"));
            }

            // 1. Check mapped security groups inside an EC2 instance
            JsonNode securityGroups = root.get("securityGroups");
            if (securityGroups != null && securityGroups.isArray()) {
                for (JsonNode sg : securityGroups) {
                    RuleEvaluationResult r = evaluateInboundRules(sg.get("inboundRules"), sg.path("groupId").asText(resource.getResourceId()), resource);
                    if (r.isViolated()) return r;
                }
            }

            // 2. Check direct inbound rules if resource is a standalone Security Group
            JsonNode directRules = root.get("inboundRules");
            if (directRules != null && directRules.isArray()) {
                RuleEvaluationResult r = evaluateInboundRules(directRules, resource.getResourceId(), resource);
                if (r.isViolated()) return r;
            }

            // 3. Fallback check for simulated legacy keys
            boolean sshOpen = configuration.contains("\"sshSource\":\"0.0.0.0/0\"") || configuration.contains("\"sshSource\": \"0.0.0.0/0\"");
            boolean sshPort = configuration.contains("\"sshPort\":\"22\"") || configuration.contains("\"sshPort\": \"22\"") || configuration.contains("\"sshPort\": 22");

            if (sshOpen && sshPort) {
                Map<String, Object> ev = new HashMap<>();
                ev.put("resourceId", resource.getResourceId());
                ev.put("port", 22);
                ev.put("source", "0.0.0.0/0");
                ev.put("flagged", "LEGACY_CONFIG");

                return RuleEvaluationResult.violation(
                        RULE_ID,
                        "Inbound SSH Port 22 Open to Internet",
                        "Resource configuration indicates SSH port 22 is exposed to 0.0.0.0/0.",
                        "CRITICAL",
                        objectMapper.writeValueAsString(ev),
                        "Restrict port 22 ingress to authorized bastion IPs or use AWS SSM."
                );
            }

        } catch (Exception e) {
            return RuleEvaluationResult.error(RULE_ID, "Failed to evaluate EC2 Security Group rules: " + e.getMessage());
        }

        return RuleEvaluationResult.pass(RULE_ID);
    }

    private RuleEvaluationResult evaluateInboundRules(JsonNode rules, String sgId, CloudResource resource) throws Exception {
        if (rules == null || !rules.isArray()) {
            return RuleEvaluationResult.pass(RULE_ID);
        }

        for (JsonNode r : rules) {
            int from = r.has("fromPort") ? r.get("fromPort").asInt() : -1;
            int to = r.has("toPort") ? r.get("toPort").asInt() : -1;
            boolean isPublic = r.has("publicIpv4") && r.get("publicIpv4").asBoolean();

            if (isPublic && isSensitivePort(from, to)) {
                int exposedPort = (from > 0) ? from : 22;
                String protocol = r.path("protocol").asText("tcp");

                Map<String, Object> evidence = new HashMap<>();
                evidence.put("securityGroupId", sgId);
                evidence.put("resourceName", resource.getResourceName() != null ? resource.getResourceName() : sgId);
                evidence.put("port", exposedPort);
                evidence.put("protocol", protocol);
                evidence.put("source", "0.0.0.0/0");
                evidence.put("exposure", "INTERNET_OPEN");

                return RuleEvaluationResult.violation(
                        RULE_ID,
                        "Inbound SSH/Administrative Port Open to the Internet",
                        String.format("Security group '%s' permits unrestricted inbound traffic from 0.0.0.0/0 on port %d (%s).",
                                sgId, exposedPort, protocol),
                        "CRITICAL",
                        objectMapper.writeValueAsString(evidence),
                        "1. Open EC2 Console > Security Groups > " + sgId + ".\n" +
                        "2. Edit Inbound Rules and delete ingress rule allowing 0.0.0.0/0 or ::/0 on port " + exposedPort + ".\n" +
                        "3. Use AWS Systems Manager Session Manager for audited shell access without public ports."
                );
            }
        }

        return RuleEvaluationResult.pass(RULE_ID);
    }

    private boolean isSensitivePort(int from, int to) {
        if (from <= 22 && to >= 22) return true;
        if (from <= 3389 && to >= 3389) return true;
        if (from == -1 && to == -1) return true;
        return false;
    }

    @Override
    public String getRuleId() {
        return RULE_ID;
    }
}
