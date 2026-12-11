import { request, withAccountId } from './http'

export interface PolicyRuleStatus {
  ruleId: string
  name: string
  severity: string
  resourceType: string
  passing: boolean
  violationCount: number
}

export interface SecurityPolicy {
  id: string
  name: string
  description: string
  category: string
  benchmarkReference: string
  totalRules: number
  passingRules: number
  violatingRules: number
  compliancePercentage: number
  rules: PolicyRuleStatus[]
}

export interface PoliciesOverviewResponse {
  overallCompliancePercentage: number
  totalPolicies: number
  totalControls: number
  passingControls: number
  failingControls: number
  policies: SecurityPolicy[]
}

export const getPolicies = (accountId?: number | string | null): Promise<PoliciesOverviewResponse> =>
  request<PoliciesOverviewResponse>(withAccountId('/api/policies', accountId))
