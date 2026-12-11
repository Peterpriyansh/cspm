-- Sentinel CSPM Baseline Security Posture Rules Migration V2
-- Seeds foundational CIS AWS Foundations and Cloud Security Posture Rules

INSERT INTO security_rules (rule_id, name, description, severity, resource_type, enabled)
VALUES
    ('CSPM-IAM-001', 'IAM User Multi-Factor Authentication', 'Ensures all IAM users have at least one active MFA device enabled.', 'HIGH', 'IAM_USER', true),
    ('CSPM-S3-001', 'S3 Bucket Public Exposure Check', 'Detects S3 buckets granting public access via bucket policy or public ACL grants.', 'CRITICAL', 'S3', true),
    ('CSPM-S3-002', 'S3 Block Public Access Enforcement', 'Verifies all 4 AWS S3 Block Public Access guardrails are fully enabled on buckets.', 'HIGH', 'S3', true),
    ('CSPM-S3-003', 'S3 Server-Side Encryption at Rest', 'Ensures Amazon S3 buckets enforce default server-side encryption (SSE-S3 or SSE-KMS).', 'MEDIUM', 'S3', true),
    ('CSPM-EC2-001', 'EC2 Security Group SSH Port 22 Restriction', 'Flags EC2 security groups with inbound TCP port 22 open to 0.0.0.0/0 or ::/0.', 'CRITICAL', 'SECURITY_GROUP', true),
    ('CSPM-EC2-002', 'EC2 Security Group RDP Port 3389 Restriction', 'Flags EC2 security groups with inbound TCP port 3389 (RDP) open to the public internet.', 'CRITICAL', 'SECURITY_GROUP', true),
    ('CSPM-CT-001', 'CloudTrail Logging Active and Multi-Region', 'Verifies CloudTrail trails are actively logging management events across all AWS regions.', 'HIGH', 'CLOUDTRAIL', true),
    ('CSPM-CT-002', 'CloudTrail Missing Baseline Check', 'Flags AWS accounts with zero configured CloudTrail trails.', 'CRITICAL', 'CLOUDTRAIL_CONFIG', true),
    ('CSPM-BAK-001', 'EBS Volume Encryption & Backup Check', 'Verifies Amazon EBS volumes are encrypted at rest and have snapshot recovery baselines.', 'HIGH', 'EBS_VOLUME', true)
ON CONFLICT (rule_id) DO NOTHING;
