import { request } from './http'
import type { Asset } from '@/types'

export type CloudResource = {
  id: number | string
  resourceId: string
  resourceType: string
  resourceName: string
  region: string
  status: string
  configuration: string
}

function toAsset(resource: CloudResource): Asset {
  let risk: Asset['risk'] = 'LOW'
  if (resource.status === 'NON_COMPLIANT' || resource.status === 'AT_RISK') {
    risk = 'HIGH'
  } else if (resource.resourceType === 'SECURITY_GROUP' || resource.resourceType === 'IAM_USER') {
    risk = 'HIGH'
  }

  return {
    id: String(resource.id),
    name: resource.resourceName || resource.resourceId,
    resourceId: resource.resourceId,
    service: resource.resourceType,
    region: resource.region || 'us-east-1',
    account: 'AWS Account',
    environment: 'Production',
    risk,
    status: (resource.status as Asset['status']) || 'MONITORED',
    lastSeen: 'Live AWS',
  }
}

export const getAssets = async (accountId?: number | string | null): Promise<Asset[]> => {
  const url = accountId !== undefined && accountId !== null && accountId !== '' && accountId !== 'ALL'
    ? `/api/cloud/accounts/${accountId}/resources`
    : `/api/cloud/resources`

  const resources = await request<CloudResource[]>(
    url,
    () => []
  )

  return resources.map(toAsset)
}