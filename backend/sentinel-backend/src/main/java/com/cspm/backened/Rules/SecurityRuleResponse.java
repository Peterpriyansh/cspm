package com.cspm.backened.Rules;

public class SecurityRuleResponse {

    private Long id;
    private String ruleId;
    private String name;
    private String description;
    private String severity;
    private String resourceType;
    private boolean enabled;

    public SecurityRuleResponse(
            Long id,
            String ruleId,
            String name,
            String description,
            String severity,
            String resourceType,
            boolean enabled) {

        this.id = id;
        this.ruleId = ruleId;
        this.name = name;
        this.description = description;
        this.severity = severity;
        this.resourceType = resourceType;
        this.enabled = enabled;
    }

    public Long getId() {
        return id;
    }

    public String getRuleId() {
        return ruleId;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public String getSeverity() {
        return severity;
    }

    public String getResourceType() {
        return resourceType;
    }

    public boolean isEnabled() {
        return enabled;
    }
}