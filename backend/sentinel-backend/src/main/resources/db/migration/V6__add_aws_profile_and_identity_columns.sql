-- Migration V6: Add AWS CLI profile name and STS caller identity metadata to cloud_accounts
ALTER TABLE cloud_accounts ADD COLUMN IF NOT EXISTS aws_profile VARCHAR(100);
ALTER TABLE cloud_accounts ADD COLUMN IF NOT EXISTS caller_arn VARCHAR(255);
ALTER TABLE cloud_accounts ADD COLUMN IF NOT EXISTS caller_identity VARCHAR(150);
