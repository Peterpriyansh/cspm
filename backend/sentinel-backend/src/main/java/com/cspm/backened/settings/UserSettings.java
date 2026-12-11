package com.cspm.backened.settings;

import com.cspm.backened.users.user;
import jakarta.persistence.*;

@Entity
@Table(name = "user_settings")
public class UserSettings {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private user user;

    @Column(nullable = false)
    private String displayName = "Sentinel Operator";

    @Column(nullable = false)
    private String timezone = "UTC";

    @Column(nullable = false)
    private boolean requireMfa = true;

    @Column(nullable = false)
    private int sessionTimeoutMinutes = 30;

    @Column(nullable = false)
    private boolean critAlertEmail = true;

    @Column(nullable = false)
    private boolean scanDoneNotify = true;

    @Column(nullable = false)
    private boolean weeklyDigest = false;

    @Column(nullable = false)
    private String scanCadence = "Daily";

    @Column(nullable = false)
    private boolean autoScanNewAccounts = true;

    @Column(nullable = false)
    private String alertSeverityThreshold = "High and above";

    @Column(nullable = false)
    private String primaryBenchmark = "CIS AWS Foundations v3.0.0";

    public UserSettings() {}

    public UserSettings(user user) {
        this.user = user;
        if (user != null) {
            this.displayName = user.getName() != null ? user.getName() : "Sentinel Operator";
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public user getUser() { return user; }
    public void setUser(user user) { this.user = user; }

    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }

    public String getTimezone() { return timezone; }
    public void setTimezone(String timezone) { this.timezone = timezone; }

    public boolean isRequireMfa() { return requireMfa; }
    public void setRequireMfa(boolean requireMfa) { this.requireMfa = requireMfa; }

    public int getSessionTimeoutMinutes() { return sessionTimeoutMinutes; }
    public void setSessionTimeoutMinutes(int sessionTimeoutMinutes) { this.sessionTimeoutMinutes = sessionTimeoutMinutes; }

    public boolean isCritAlertEmail() { return critAlertEmail; }
    public void setCritAlertEmail(boolean critAlertEmail) { this.critAlertEmail = critAlertEmail; }

    public boolean isScanDoneNotify() { return scanDoneNotify; }
    public void setScanDoneNotify(boolean scanDoneNotify) { this.scanDoneNotify = scanDoneNotify; }

    public boolean isWeeklyDigest() { return weeklyDigest; }
    public void setWeeklyDigest(boolean weeklyDigest) { this.weeklyDigest = weeklyDigest; }

    public String getScanCadence() { return scanCadence; }
    public void setScanCadence(String scanCadence) { this.scanCadence = scanCadence; }

    public boolean isAutoScanNewAccounts() { return autoScanNewAccounts; }
    public void setAutoScanNewAccounts(boolean autoScanNewAccounts) { this.autoScanNewAccounts = autoScanNewAccounts; }

    public String getAlertSeverityThreshold() { return alertSeverityThreshold; }
    public void setAlertSeverityThreshold(String alertSeverityThreshold) { this.alertSeverityThreshold = alertSeverityThreshold; }

    public String getPrimaryBenchmark() { return primaryBenchmark; }
    public void setPrimaryBenchmark(String primaryBenchmark) { this.primaryBenchmark = primaryBenchmark; }
}
