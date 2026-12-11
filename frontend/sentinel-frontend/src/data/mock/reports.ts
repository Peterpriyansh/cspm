import type { Report } from '@/types'
export const reportTypes = ['Security Posture', 'Executive', 'Compliance', 'Risk', 'Scan', 'Asset Inventory', 'Findings']
export const reports: Report[] = [
  { id: 'RPT-398', name: 'Security Posture Report', type: 'Security Posture', date: '2026-10-01', environment: 'Production', score: 78, status: 'READY' },
  { id: 'RPT-397', name: 'Compliance Report (CIS AWS mapping)', type: 'Compliance', date: '2026-09-30', environment: 'Production', score: 74, status: 'READY' },
  { id: 'RPT-396', name: 'Executive Report', type: 'Executive', date: '2026-10-03', environment: 'Production', score: 78, status: 'SCHEDULED' },
]
