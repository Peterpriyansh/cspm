import { request, withAccountId } from './http'

export type BackendScanHistory = {
  id: number
  status: string
  findingsCount: number
  resourcesScanned?: number
  scanScope?: string
  errorSummary?: string
  scannedAt: string
  completedAt?: string
}

export type AwsConnectionInfo = {
  accountId: string | null
  arn: string | null
  userId: string | null
  identityName?: string | null
  identityType?: string | null
  profileName?: string | null
  region?: string | null
  connected: boolean
  status?: 'CONNECTED' | 'DISCONNECTED' | 'ERROR' | string
  errorCategory?: string | null
  message: string
  verifiedAt?: string | null
}

export type ScanHistoryRecord = {
  id: number
  status: string
  findingsCount: number
  resourcesScanned: number
  scanScope: string
  errorSummary?: string
  coverageDetails?: string
  scannedAt: string
  completedAt?: string
  cloudAccount?: {
    id: number
    accountName: string
    accountIdentifier: string
  }
}

export type FullScanResponse = {
  scanId: number
  accountId: string
  status: string
  resourcesScanned: number
  findingsCount: number
  errorSummary?: string
  findings: any[]
}

export const getScanHistory = (resourceId: number) =>
  request<BackendScanHistory[]>(`/api/cloud/resources/${resourceId}/scan-history`)

export const getAwsConnection = (
  accountId?: number | string,
  profile?: string,
  region?: string
) => {
  const params = new URLSearchParams()
  if (accountId !== undefined && accountId !== null && accountId !== '') {
    params.set('accountId', String(accountId))
  }
  if (profile) {
    params.set('profile', profile)
  }
  if (region) {
    params.set('region', region)
  }
  const qs = params.toString()
  return request<AwsConnectionInfo>(`/api/security-scan/connection${qs ? `?${qs}` : ''}`)
}

export const getScanHistoryList = (accountId?: number | string | null) =>
  request<ScanHistoryRecord[]>(withAccountId('/api/security-scan/history', accountId))

export const runFullAwsScan = (region = 'us-east-1', accountId?: number | string) => {
  const params = new URLSearchParams({ region })
  if (accountId) {
    params.set('accountId', String(accountId))
  }
  return request<FullScanResponse>(
    `/api/security-scan/run?${params.toString()}`,
    undefined,
    { method: 'POST' }
  )
}
