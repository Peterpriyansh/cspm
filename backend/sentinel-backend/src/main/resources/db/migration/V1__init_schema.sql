-- Sentinel CSPM Production Database Schema Migration V1
-- Target Database: PostgreSQL 14+ / 16+ / 17+

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'USER'
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- 2. Cloud Accounts Table
CREATE TABLE IF NOT EXISTS cloud_accounts (
    id BIGSERIAL PRIMARY KEY,
    account_name VARCHAR(255) NOT NULL,
    provider VARCHAR(50) NOT NULL DEFAULT 'AWS',
    account_identifier VARCHAR(100) NOT NULL,
    region VARCHAR(50) NOT NULL DEFAULT 'us-east-1',
    role_arn VARCHAR(255),
    remediation_role_arn VARCHAR(255),
    external_id VARCHAR(100),
    status VARCHAR(50) DEFAULT 'CONNECTED',
    last_error VARCHAR(1000),
    last_validated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    user_id BIGINT NOT NULL,
    CONSTRAINT fk_cloud_accounts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_cloud_accounts_user_id ON cloud_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_cloud_accounts_identifier ON cloud_accounts(account_identifier);

-- 3. Cloud Resources Table
CREATE TABLE IF NOT EXISTS cloud_resources (
    id BIGSERIAL PRIMARY KEY,
    resource_id VARCHAR(255) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_name VARCHAR(255) NOT NULL,
    region VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL,
    configuration TEXT NOT NULL,
    cloud_account_id BIGINT NOT NULL,
    CONSTRAINT fk_cloud_resources_account FOREIGN KEY (cloud_account_id) REFERENCES cloud_accounts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_cloud_resources_account_id ON cloud_resources(cloud_account_id);
CREATE INDEX IF NOT EXISTS idx_cloud_resources_type ON cloud_resources(resource_type);
CREATE INDEX IF NOT EXISTS idx_cloud_resources_resource_id ON cloud_resources(resource_id);

-- 4. Security Rules Table
CREATE TABLE IF NOT EXISTS security_rules (
    id BIGSERIAL PRIMARY KEY,
    rule_id VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    description VARCHAR(2000) NOT NULL,
    severity VARCHAR(50) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_security_rules_rule_id ON security_rules(rule_id);
CREATE INDEX IF NOT EXISTS idx_security_rules_severity ON security_rules(severity);

-- 5. Findings Table
CREATE TABLE IF NOT EXISTS findings (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description VARCHAR(2000) NOT NULL,
    severity VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL,
    rule_id VARCHAR(100) NOT NULL,
    evidence TEXT,
    remediation TEXT,
    first_seen TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_seen TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    cloud_resource_id BIGINT NOT NULL,
    CONSTRAINT fk_findings_resource FOREIGN KEY (cloud_resource_id) REFERENCES cloud_resources(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_findings_resource_id ON findings(cloud_resource_id);
CREATE INDEX IF NOT EXISTS idx_findings_severity ON findings(severity);
CREATE INDEX IF NOT EXISTS idx_findings_status ON findings(status);
CREATE INDEX IF NOT EXISTS idx_findings_rule_id ON findings(rule_id);

-- 6. Scan History Table
CREATE TABLE IF NOT EXISTS scan_history (
    id BIGSERIAL PRIMARY KEY,
    status VARCHAR(50) NOT NULL,
    findings_count INT NOT NULL DEFAULT 0,
    resources_scanned INT NOT NULL DEFAULT 0,
    scan_scope VARCHAR(100) DEFAULT 'us-east-1',
    error_summary TEXT,
    scanned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,
    cloud_account_id BIGINT,
    resource_id BIGINT,
    CONSTRAINT fk_scan_history_account FOREIGN KEY (cloud_account_id) REFERENCES cloud_accounts(id) ON DELETE CASCADE,
    CONSTRAINT fk_scan_history_resource FOREIGN KEY (resource_id) REFERENCES cloud_resources(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_scan_history_account_id ON scan_history(cloud_account_id);
CREATE INDEX IF NOT EXISTS idx_scan_history_scanned_at ON scan_history(scanned_at);

-- 7. Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    action VARCHAR(100) NOT NULL,
    description VARCHAR(1000) NOT NULL,
    timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(50) NOT NULL DEFAULT '127.0.0.1',
    user_id BIGINT NOT NULL,
    CONSTRAINT fk_audit_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp);

-- 8. Exception Requests Table
CREATE TABLE IF NOT EXISTS exception_requests (
    id BIGSERIAL PRIMARY KEY,
    reason VARCHAR(1000) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP,
    finding_id BIGINT NOT NULL,
    requested_by BIGINT NOT NULL,
    CONSTRAINT fk_exception_finding FOREIGN KEY (finding_id) REFERENCES findings(id) ON DELETE CASCADE,
    CONSTRAINT fk_exception_user FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_exception_finding_id ON exception_requests(finding_id);
CREATE INDEX IF NOT EXISTS idx_exception_user_id ON exception_requests(requested_by);

-- 9. User Settings Table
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
