import type { Asset } from '@/types'
const A = 'Engineering Production', B = 'Analytics Platform', C = 'Payment Services', D = 'Security Operations'
export const assets: Asset[] = [
  { id: 'a1', name: 'prod-customer-data-exports', resourceId: 'arn:aws:s3:::prod-customer-data-exports', service: 'S3', region: 'us-east-1', account: A, environment: 'Production', risk: 'CRITICAL', status: 'AT_RISK', lastSeen: '2026-10-03 06:12' },
  { id: 'a2', name: 'bastion-access', resourceId: 'sg-0a41c9e2', service: 'Security Groups', region: 'us-west-2', account: B, environment: 'Staging', risk: 'HIGH', status: 'AT_RISK', lastSeen: '2026-10-03 06:12' },
  { id: 'a3', name: 'payments-api-prod-01', resourceId: 'i-0b7d3a91c4e28f650', service: 'EC2', region: 'us-east-1', account: C, environment: 'Production', risk: 'MEDIUM', status: 'AT_RISK', lastSeen: '2026-10-03 06:12' },
  { id: 'a4', name: 'orders-db-primary', resourceId: 'db-ORDERSPRIMARY7K2', service: 'RDS', region: 'eu-west-1', account: C, environment: 'Production', risk: 'LOW', status: 'SECURE', lastSeen: '2026-10-03 06:12' },
  { id: 'a5', name: 'svc-payments-deploy', resourceId: 'AIDAJ4PX2EXAMPLE9QW', service: 'IAM', region: 'global', account: C, environment: 'Production', risk: 'HIGH', status: 'AT_RISK', lastSeen: '2026-10-03 06:12' },
  { id: 'a6', name: 'org-trail-eu', resourceId: 'arn:aws:cloudtrail:eu-west-1:org-trail-eu', service: 'CloudTrail', region: 'eu-west-1', account: D, environment: 'Production', risk: 'MEDIUM', status: 'AT_RISK', lastSeen: '2026-10-03 06:12' },
  { id: 'a7', name: 'etl-nightly-transform', resourceId: 'arn:aws:lambda:ap-south-1:function:etl-nightly', service: 'Lambda', region: 'ap-south-1', account: B, environment: 'Staging', risk: 'LOW', status: 'SECURE', lastSeen: '2026-10-03 06:10' },
  { id: 'a8', name: 'staging-build-artifacts', resourceId: 'arn:aws:s3:::staging-build-artifacts', service: 'S3', region: 'us-west-2', account: B, environment: 'Staging', risk: 'LOW', status: 'AT_RISK', lastSeen: '2026-10-03 06:10' },
  { id: 'a9', name: 'kms-payments-cmk', resourceId: 'key/7c1e4a2b-demo-cmk', service: 'KMS', region: 'us-east-1', account: C, environment: 'Production', risk: 'INFO', status: 'SECURE', lastSeen: '2026-10-03 06:12' },
  { id: 'a10', name: 'eks-analytics-cluster', resourceId: 'eks-analytics-prod', service: 'EKS', region: 'ap-south-1', account: B, environment: 'Staging', risk: 'MEDIUM', status: 'UNKNOWN', lastSeen: '2026-10-02 22:41' },
  { id: 'a11', name: 'vol-0f2a7c19d3e84b6a1', resourceId: 'vol-0f2a7c19d3e84b6a1', service: 'EBS', region: 'us-east-1', account: A, environment: 'Production', risk: 'MEDIUM', status: 'AT_RISK', lastSeen: '2026-10-03 06:12' },
  { id: 'a12', name: 'public-web-alb', resourceId: 'app/public-web-alb/50dc6c495c0c9188', service: 'Load Balancers', region: 'us-east-1', account: A, environment: 'Production', risk: 'LOW', status: 'SECURE', lastSeen: '2026-10-03 06:12' },
]
