package com.cspm.backened.Rules;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class CreateSecurityRuleRequest {

    @NotBlank(message = "Rule ID is required")
    @Size(max = 100, message = "Rule ID must not exceed 100 characters")
    private String ruleId;

    @NotBlank(message = "Rule name is required")
    @Size(max = 200, message = "Rule name must not exceed 200 characters")
    private String name;

    @NotBlank(message = "Rule description is required")
    @Size(max = 2000, message = "Rule description must not exceed 2000 characters")
    private String description;

    @NotBlank(message = "Rule severity is required")
    @Size(max = 50, message = "Rule severity must not exceed 50 characters")
    private String severity;

    @NotBlank(message = "Resource type is required")
    @Size(max = 100, message = "Resource type must not exceed 100 characters")
    private String resourceType;

    public CreateSecurityRuleRequest() {
    }

    public String getRuleId() {
        return ruleId;
    }

    public void setRuleId(String ruleId) {
        this.ruleId = ruleId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getSeverity() {
        return severity;
    }

    public void setSeverity(String severity) {
        this.severity = severity;
    }

    public String getResourceType() {
        return resourceType;
    }

    public void setResourceType(String resourceType) {
        this.resourceType = resourceType;
    }
}