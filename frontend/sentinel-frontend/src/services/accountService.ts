import { request } from './http'

export type CloudAccount = {
  id: number | string
  accountName: string
  provider: string
  accountIdentifier: string
  region: string
  awsProfile?: string
  callerArn?: string
  callerIdentity?: string
  roleArn?: string
  remediationRoleArn?: string
  externalId?: string
  status?: 'CONNECTED' | 'DISCONNECTED' | 'ERROR' | string
  lastError?: string | null
  lastValidatedAt?: string
  name?: string
  environment?: string
  accountId?: string
  assets?: number
  findings?: number
  score?: number
  lastScan?: string
}

export type SetupGuidance = {
  externalId: string
  configuredProfile?: string
  configuredRegion?: string
  trustPolicyTemplate: string
  scanPolicyTemplate: string
  remediationPolicyTemplate: string
  documentation: string
}

export const getAccounts = (_scope?: any) =>
  request<CloudAccount[]>('/api/cloud/accounts')

export const connectAccount = (payload: {
  accountName?: string
  accountIdentifier?: string
  region: string
  awsProfile?: string
  roleArn?: string
  remediationRoleArn?: string
  externalId?: string
}) =>
  request<CloudAccount>('/api/cloud/accounts', undefined, {
    method: 'POST',
    body: {
      ...payload,
      provider: 'AWS',
    },
  })

export const verifyAccount = (
  id: number | string,
  overrides?: { region?: string; awsProfile?: string }
) => {
  const params = new URLSearchParams()
  if (overrides?.region) params.set('region', overrides.region)
  if (overrides?.awsProfile) params.set('awsProfile', overrides.awsProfile)
  const qs = params.toString()
  return request<CloudAccount>(`/api/cloud/accounts/${id}/verify${qs ? `?${qs}` : ''}`, undefined, {
    method: 'POST',
  })
}

export const disconnectAccount = (id: number | string) =>
  request<CloudAccount>(`/api/cloud/accounts/${id}/disconnect`, undefined, {
    method: 'POST',
  })

export const getSetupGuidance = () =>
  request<SetupGuidance>('/api/cloud/accounts/guidance')
