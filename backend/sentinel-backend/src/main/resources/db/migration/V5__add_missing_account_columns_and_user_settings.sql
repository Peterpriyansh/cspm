-- Migration V5: Add missing cloud_accounts columns and user_settings table
ALTER TABLE cloud_accounts ADD COLUMN IF NOT EXISTS role_arn VARCHAR(255);
ALTER TABLE cloud_accounts ADD COLUMN IF NOT EXISTS remediation_role_arn VARCHAR(255);
ALTER TABLE cloud_accounts ADD COLUMN IF NOT EXISTS external_id VARCHAR(100);
ALTER TABLE cloud_accounts ADD COLUMN IF NOT EXISTS last_error VARCHAR(1000);

CREATE TABLE IF NOT EXISTS user_settings (
    id BIGSERIAL PRIMARY KEY,
    display_name VARCHAR(255) NOT NULL DEFAULT 'Sentinel Operator',
    timezone VARCHAR(100) NOT NULL DEFAULT 'UTC',
    require_mfa BOOLEAN NOT NULL DEFAULT TRUE,
    session_timeout_minutes INT NOT NULL DEFAULT 30,
    crit_alert_email BOOLEAN NOT NULL DEFAULT TRUE,
    scan_done_notify BOOLEAN NOT NULL DEFAULT TRUE,
    weekly_digest BOOLEAN NOT NULL DEFAULT FALSE,
    scan_cadence VARCHAR(50) NOT NULL DEFAULT 'Daily',
    auto_scan_new_accounts BOOLEAN NOT NULL DEFAULT TRUE,
    alert_severity_threshold VARCHAR(100) NOT NULL DEFAULT 'High and above',
    primary_benchmark VARCHAR(255) NOT NULL DEFAULT 'CIS AWS Foundations v3.0.0',
    user_id BIGINT NOT NULL UNIQUE,
    CONSTRAINT fk_user_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_settings_user_id ON user_settings(user_id);
