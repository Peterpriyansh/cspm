package com.cspm.backened.dashboard;

public class DashboardResponse {

    private long totalResources;
    private long totalFindings;

    private long criticalFindings;
    private long highFindings;
    private long mediumFindings;
    private long lowFindings;

    private long openFindings;
    private long inProgressFindings;
    private long resolvedFindings;
    private long suppressedFindings;

    private int securityScore;
    private int postureScore;
    private int compliancePercentage;

    public DashboardResponse() {
    }

    public long getTotalResources() {
        return totalResources;
    }

    public void setTotalResources(long totalResources) {
        this.totalResources = totalResources;
    }

    public long getTotalFindings() {
        return totalFindings;
    }

    public void setTotalFindings(long totalFindings) {
        this.totalFindings = totalFindings;
    }

    public long getCriticalFindings() {
        return criticalFindings;
    }

    public void setCriticalFindings(long criticalFindings) {
        this.criticalFindings = criticalFindings;
    }

    public long getHighFindings() {
        return highFindings;
    }

    public void setHighFindings(long highFindings) {
        this.highFindings = highFindings;
    }

    public long getMediumFindings() {
        return mediumFindings;
    }

    public void setMediumFindings(long mediumFindings) {
        this.mediumFindings = mediumFindings;
    }

    public long getLowFindings() {
        return lowFindings;
    }

    public void setLowFindings(long lowFindings) {
        this.lowFindings = lowFindings;
    }

    public long getOpenFindings() {
        return openFindings;
    }

    public void setOpenFindings(long openFindings) {
        this.openFindings = openFindings;
    }

    public long getInProgressFindings() {
        return inProgressFindings;
    }

    public void setInProgressFindings(long inProgressFindings) {
        this.inProgressFindings = inProgressFindings;
    }

    public long getResolvedFindings() {
        return resolvedFindings;
    }

    public void setResolvedFindings(long resolvedFindings) {
        this.resolvedFindings = resolvedFindings;
    }

    public long getSuppressedFindings() {
        return suppressedFindings;
    }

    public void setSuppressedFindings(long suppressedFindings) {
        this.suppressedFindings = suppressedFindings;
    }

    public int getSecurityScore() {
        return securityScore;
    }

    public void setSecurityScore(int securityScore) {
        this.securityScore = securityScore;
        this.postureScore = securityScore;
    }

    public int getPostureScore() {
        return postureScore > 0 ? postureScore : securityScore;
    }

    public void setPostureScore(int postureScore) {
        this.postureScore = postureScore;
        this.securityScore = postureScore;
    }

    public int getCompliancePercentage() {
        return compliancePercentage;
    }

    public void setCompliancePercentage(int compliancePercentage) {
        this.compliancePercentage = compliancePercentage;
    }
}
