import { request, withAccountId } from './http'
import type { RemediationTask } from '@/types'

export interface RemediationPreview {
  findingId: number
  ruleId: string
  resourceId: string
  resourceName: string
  actionType: string
  riskDescription: string
  awsEvidence: string
  proposedChange: string
  expectedResult: string
  requiredPermissions: string
  availabilityImpact: string
  roleArnToUse: string
  accountIdentifier: string
  canAutomate: boolean
  manualInstructions: string
}

export interface RemediationExecutionResult {
  findingId: number
  actionType: string
  success: boolean
  verified: boolean
  findingStatus: string
  message: string
  roleArnUsed: string
  timestamp: string
}

export const getTasks = (accountId?: number | string | null) =>
  request<{ tasks: RemediationTask[]; owners: string[] }>(withAccountId('/api/remediation', accountId))

export const getPreview = (findingId: number) =>
  request<RemediationPreview>(`/api/remediation/preview/${findingId}`)

export const applyRemediation = (findingId: number) =>
  request<RemediationExecutionResult>(`/api/remediation/apply/${findingId}`, undefined, {
    method: 'POST'
  })
