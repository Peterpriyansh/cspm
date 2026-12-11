import { request } from './http'

export interface SecurityRule {
  id: number
  ruleId: string
  name: string
  description: string
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO'
  resourceType: string
  enabled: boolean
}

export const getSecurityRules = (): Promise<SecurityRule[]> =>
  request<SecurityRule[]>('/api/rules')
