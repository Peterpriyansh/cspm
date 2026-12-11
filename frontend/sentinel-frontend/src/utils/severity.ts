import type { Severity } from '@/types'
export const SEVERITY_ORDER: Severity[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO']
export const sevRank = (s: string) => SEVERITY_ORDER.indexOf(s as Severity)
export const RISK_SCORE: Record<Severity, number> = { CRITICAL: 95, HIGH: 78, MEDIUM: 55, LOW: 30, INFO: 10 }
