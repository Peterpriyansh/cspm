package com.cspm.backened.Findings;

public class FindingResponse {

    private Long id;
    private String title;
    private String description;
    private String severity;
    private String status;
    private String ruleId;
    private Long resourceId;

    public FindingResponse(
            Long id,
            String title,
            String description,
            String severity,
            String status,
            String ruleId,
            Long resourceId) {

        this.id = id;
        this.title = title;
        this.description = description;
        this.severity = severity;
        this.status = status;
        this.ruleId = ruleId;
        this.resourceId = resourceId;
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public String getSeverity() {
        return severity;
    }

    public String getStatus() {
        return status;
    }

    public String getRuleId() {
        return ruleId;
    }

    public Long getResourceId() {
        return resourceId;
    }
}