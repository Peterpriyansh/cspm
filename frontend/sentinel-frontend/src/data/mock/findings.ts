import type { Finding } from '@/types'
export const findings: Finding[] = [
  { id: 'FND-1042', title: 'S3 bucket allows public access', severity: 'CRITICAL', service: 'S3', resource: 'prod-customer-data-exports', region: 'us-east-1', account: 'Engineering Production', status: 'OPEN', firstSeen: '2026-09-28', rule: 'CSPM-AWS-S3-001' },
  { id: 'FND-1038', title: 'Root account has active access key', severity: 'CRITICAL', service: 'IAM', resource: 'root-account', region: 'global', account: 'Production Security Account', status: 'IN_PROGRESS', firstSeen: '2026-09-25', rule: 'CSPM-IAM-002' },
  { id: 'FND-1031', title: 'Security group exposes SSH to internet', severity: 'HIGH', service: 'EC2', resource: 'sg-0a41c9e2 (bastion-access)', region: 'us-west-2', account: 'Analytics Platform', status: 'OPEN', firstSeen: '2026-09-22', rule: 'CSPM-NET-001' },
  { id: 'FND-1027', title: 'IAM user has excessive permissions', severity: 'HIGH', service: 'IAM', resource: 'svc-payments-deploy', region: 'global', account: 'Payment Services', status: 'OPEN', firstSeen: '2026-09-20', rule: 'CSPM-IAM-003' },
  { id: 'FND-1019', title: 'RDP exposed to internet', severity: 'HIGH', service: 'EC2', resource: 'sg-07be31d4 (win-batch)', region: 'ap-south-1', account: 'Analytics Platform', status: 'OPEN', firstSeen: '2026-09-18', rule: 'CSPM-NET-002' },
  { id: 'FND-1012', title: 'CloudTrail logging incomplete', severity: 'MEDIUM', service: 'CloudTrail', resource: 'org-trail-eu', region: 'eu-west-1', account: 'Security Operations', status: 'OPEN', firstSeen: '2026-09-15', rule: 'CSPM-LOG-001' },
  { id: 'FND-1008', title: 'EBS volume is not encrypted', severity: 'MEDIUM', service: 'EBS', resource: 'vol-0f2a7c19d3e84b6a1', region: 'us-east-1', account: 'Engineering Production', status: 'ACCEPTED', firstSeen: '2026-09-10', rule: 'CSPM-ENC-001' },
  { id: 'FND-0994', title: 'IAM user without MFA', severity: 'MEDIUM', service: 'IAM', resource: 'j.menon', region: 'global', account: 'Payment Services', status: 'RESOLVED', firstSeen: '2026-09-02', rule: 'CSPM-IAM-001' },
  { id: 'FND-0981', title: 'S3 bucket default encryption disabled', severity: 'LOW', service: 'S3', resource: 'staging-build-artifacts', region: 'us-west-2', account: 'Analytics Platform', status: 'OPEN', firstSeen: '2026-08-29', rule: 'CSPM-S3-002' },
]
