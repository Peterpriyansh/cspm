import type { RemediationTask } from '@/types'
export const owners = ['A. Rao', 'S. Iyer', 'M. Khan', 'Unassigned']
export const tasks: RemediationTask[] = [
  { id: 'TSK-310', finding: 'S3 bucket allows public access', resource: 'prod-customer-data-exports', severity: 'CRITICAL', owner: 'A. Rao', due: '2026-10-05', status: 'OPEN' },
  { id: 'TSK-307', finding: 'Root account has active access key', resource: 'root-account', severity: 'CRITICAL', owner: 'S. Iyer', due: '2026-10-06', status: 'IN_PROGRESS' },
  { id: 'TSK-301', finding: 'Security group exposes SSH to internet', resource: 'sg-0a41c9e2', severity: 'HIGH', owner: 'M. Khan', due: '2026-10-09', status: 'OPEN' },
  { id: 'TSK-296', finding: 'IAM user has excessive permissions', resource: 'svc-payments-deploy', severity: 'HIGH', owner: 'Unassigned', due: '2026-10-12', status: 'OPEN' },
  { id: 'TSK-288', finding: 'IAM user without MFA', resource: 'j.menon', severity: 'MEDIUM', owner: 'A. Rao', due: '2026-09-30', status: 'RESOLVED' },
]
