import type { ExceptionRequest } from '@/types'
export const exceptions: ExceptionRequest[] = [
  { id: 'EXC-021', finding: 'EBS volume is not encrypted', reason: 'Legacy volume, migration planned', requester: 'M. Khan', approver: 'S. Iyer', expires: '2026-12-31', status: 'APPROVED' },
  { id: 'EXC-020', finding: 'CloudTrail logging incomplete', reason: 'Awaiting org trail rollout', requester: 'S. Iyer', approver: '-', expires: '2026-11-15', status: 'PENDING' },
  { id: 'EXC-017', finding: 'S3 bucket default encryption disabled', reason: 'Temporary build bucket', requester: 'A. Rao', approver: 'S. Iyer', expires: '2026-09-01', status: 'EXPIRED' },
]
