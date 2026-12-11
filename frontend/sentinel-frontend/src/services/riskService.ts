import { request, withAccountId } from './http'

export interface RiskFactor {
  id: string
  title: string
  category: string
  severity: string
  affectedAssets: number
  riskPoints: number
  recommendation: string
}

export interface HighRiskAsset {
  id: number
  resourceId: string
  resourceName: string
  resourceType: string
  region: string
  accountName: string
  riskScore: number
  riskLevel: string
  openFindingsCount: number
  topFindingTitle: string
}

export interface RiskCenterResponse {
  overallRiskScore: number
  riskLevel: string
  totalResources: number
  exposedAssetsCount: number
  criticalFindingsCount: number
  highFindingsCount: number
  potentialScoreImprovement: number
  topRiskFactors: RiskFactor[]
  highRiskAssets: HighRiskAsset[]
  riskDistribution: Record<string, number>
}

export const getRiskOverview = (accountId?: number | string | null): Promise<RiskCenterResponse> =>
  request<RiskCenterResponse>(withAccountId('/api/risk', accountId))
