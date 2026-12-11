package com.cspm.backened.Findings;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class CreateFindingRequest {

    @NotBlank(message = "Finding title is required")
    @Size(max = 200, message = "Finding title must not exceed 200 characters")
    private String title;

    @NotBlank(message = "Finding description is required")
    @Size(max = 2000, message = "Finding description must not exceed 2000 characters")
    private String description;

    @NotBlank(message = "Finding severity is required")
    @Size(max = 50, message = "Finding severity must not exceed 50 characters")
    private String severity;

    @NotBlank(message = "Finding status is required")
    @Size(max = 50, message = "Finding status must not exceed 50 characters")
    private String status;

    @NotBlank(message = "Rule ID is required")
    @Size(max = 100, message = "Rule ID must not exceed 100 characters")
    private String ruleId;

    public CreateFindingRequest() {
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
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

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getRuleId() {
        return ruleId;
    }

    public void setRuleId(String ruleId) {
        this.ruleId = ruleId;
    }
}