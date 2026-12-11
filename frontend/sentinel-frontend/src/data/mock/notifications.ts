import type { AppNotification } from '@/types'
export const notifications: AppNotification[] = [
  { id: 'n1', title: 'Critical finding: public S3 bucket', severity: 'CRITICAL', time: '06:14', to: '/findings/FND-1042' },
  { id: 'n2', title: 'Simulated scan SCN-2291 completed', severity: 'INFO', time: '06:12', to: '/scans' },
  { id: 'n3', title: 'Security score dropped 3 points', severity: 'MEDIUM', time: 'Yesterday', to: '/trends' },
  { id: 'n4', title: 'Account Security Operations: connection error', severity: 'HIGH', time: 'Yesterday', to: '/accounts' },
]
