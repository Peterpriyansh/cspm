import type { Extras } from '@/types'
export const extras: Extras = {
  heatmap: [{ service: 'IAM', counts: [1, 3, 6, 2] }, { service: 'S3', counts: [2, 1, 3, 4] }, { service: 'EC2', counts: [0, 6, 7, 3] }, { service: 'RDS', counts: [0, 1, 4, 2] }, { service: 'Lambda', counts: [0, 1, 8, 6] }],
  riskByCategory: [{ name: 'Identity', value: 58 }, { name: 'Data', value: 49 }, { name: 'Network', value: 44 }, { name: 'Compute', value: 31 }, { name: 'Configuration', value: 27 }],
  frameworkScores: [{ name: 'CIS AWS', value: 74 }, { name: 'NIST', value: 69 }, { name: 'ISO 27001', value: 71 }, { name: 'SOC 2', value: 77 }, { name: 'PCI DSS', value: 66 }],
  modules: ['Dashboard', 'Assets', 'Findings', 'Rules', 'Scans', 'Compliance', 'Reports', 'Audit Logs', 'Settings'],
  roles: [{ role: 'Administrator', access: 'WWWWWWWWW' }, { role: 'Security Analyst', access: 'RRWWWRWR-' }, { role: 'Cloud Engineer', access: 'RWRRRRR--' }, { role: 'Auditor', access: 'RRRRRRRR-' }, { role: 'Viewer', access: 'RRR-R-R--' }],
}
