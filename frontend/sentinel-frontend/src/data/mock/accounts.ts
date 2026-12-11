import type { Account } from '@/types'
export const accounts: Account[] = [
  { id: 'acc1', name: 'Engineering Production', accountId: '482910374651', provider: 'AWS', region: 'us-east-1', environment: 'Production', status: 'SIMULATED', lastScan: '2026-10-03 06:12', assets: 38, findings: 21, score: 74 },
  { id: 'acc2', name: 'Payment Services', accountId: '715502839164', provider: 'AWS', region: 'eu-west-1', environment: 'Production', status: 'SIMULATED', lastScan: '2026-10-03 06:12', assets: 24, findings: 15, score: 81 },
  { id: 'acc3', name: 'Analytics Platform', accountId: '293847561029', provider: 'AWS', region: 'ap-south-1', environment: 'Staging', status: 'SYNCING', lastScan: '2026-10-02 22:41', assets: 21, findings: 17, score: 69 },
  { id: 'acc4', name: 'Security Operations', accountId: '840165273948', provider: 'AWS', region: 'us-west-2', environment: 'Production', status: 'ERROR', lastScan: '2026-09-30 11:03', assets: 9, findings: 8, score: 88 },
]
