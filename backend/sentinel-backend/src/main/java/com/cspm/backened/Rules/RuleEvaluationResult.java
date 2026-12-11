package com.cspm.backened.Rules;

public class RuleEvaluationResult {

    public enum Status {
        PASSED,
        VIOLATED,
        NOT_EVALUATED_PERMISSION_DENIED,
        ERROR
    }

    private final boolean violated;
    private final Status status;
    private final String ruleId;
    private final String title;
    private final String description;
    private final String severity;
    private final String evidence;
    private final String remediation;
    private final String statusNote;

    public RuleEvaluationResult(boolean violated, String ruleId, String title, String description, String severity, String evidence, String remediation) {
        this(violated ? Status.VIOLATED : Status.PASSED, ruleId, title, description, severity, evidence, remediation, null);
    }

    public RuleEvaluationResult(Status status, String ruleId, String title, String description, String severity, String evidence, String remediation, String statusNote) {
        this.status = status;
        this.violated = (status == Status.VIOLATED);
        this.ruleId = ruleId;
        this.title = title;
        this.description = description;
        this.severity = severity;
        this.evidence = evidence;
        this.remediation = remediation;
        this.statusNote = statusNote;
    }

    public static RuleEvaluationResult pass(String ruleId) {
        return new RuleEvaluationResult(Status.PASSED, ruleId, null, null, null, null, null, "Evaluated and passed");
    }

    public static RuleEvaluationResult violation(String ruleId, String title, String description, String severity, String evidence, String remediation) {
        return new RuleEvaluationResult(Status.VIOLATED, ruleId, title, description, severity, evidence, remediation, null);
    }

    public static RuleEvaluationResult permissionDenied(String ruleId, String serviceName, String note) {
        return new RuleEvaluationResult(Status.NOT_EVALUATED_PERMISSION_DENIED, ruleId, "Permission Denied: " + serviceName, note, "INFO", null, "Grant read permission: " + serviceName, note);
    }

    public static RuleEvaluationResult error(String ruleId, String errorMsg) {
        return new RuleEvaluationResult(Status.ERROR, ruleId, "Evaluation Error", errorMsg, "INFO", null, null, errorMsg);
    }

    public boolean isViolated() {
        return status == Status.VIOLATED;
    }

    public boolean isPassed() {
        return status == Status.PASSED;
    }

    public boolean isNotEvaluated() {
        return status == Status.NOT_EVALUATED_PERMISSION_DENIED || status == Status.ERROR;
    }

    public Status getStatus() {
        return status;
    }

    public String getRuleId() {
        return ruleId;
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

    public String getEvidence() {
        return evidence;
    }

    public String getRemediation() {
        return remediation;
    }

    public String getStatusNote() {
        return statusNote;
    }
}
