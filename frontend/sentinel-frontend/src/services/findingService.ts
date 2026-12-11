import { request, withAccountId } from './http'
import type { Finding, FindingStatus } from '@/types'

export type BackendFindingDto = {
  id: number
  title: string
  description: string
  severity: string
  status: string
  ruleId: string
  resourceName: string
  resourceType: string
  resourceId: string
  region: string
  accountName: string
  evidence?: string
  remediation?: string
  firstSeen?: string
  lastSeen?: string
}

function mapToFinding(dto: BackendFindingDto): Finding {
  let mappedStatus: FindingStatus = 'OPEN'
  const rawStatus = (dto.status || '').toUpperCase()
  if (rawStatus === 'RESOLVED') mappedStatus = 'RESOLVED'
  else if (rawStatus === 'IN_PROGRESS') mappedStatus = 'IN_PROGRESS'
  else if (rawStatus === 'ACCEPTED' || rawStatus === 'ACCEPTED_RISK') mappedStatus = 'ACCEPTED_RISK'
  else if (rawStatus === 'SUPPRESSED') mappedStatus = 'SUPPRESSED'
  else if (rawStatus === 'EXCEPTION') mappedStatus = 'EXCEPTION'

  return {
    id: String(dto.id),
    severity: (dto.severity as Finding['severity']) || 'HIGH',
    title: dto.title,
    resource: dto.resourceName || dto.resourceId || 'Unknown Resource',
    account: dto.accountName || 'AWS Account',
    service: dto.resourceType || 'Cloud Service',
    status: mappedStatus,
    rule: dto.ruleId,
    region: dto.region || 'global',
    firstSeen: dto.firstSeen ? new Date(dto.firstSeen).toLocaleDateString() : 'Recent',
  }
}

export const getFindings = async (accountId?: number | string | null): Promise<Finding[]> => {
  const dtos = await request<BackendFindingDto[]>(withAccountId('/api/findings', accountId))
  if (dtos && dtos.length > 0) {
    return dtos.map(mapToFinding)
  }
  return []
}

export const getFindingById = async (id: string) => {
  const dto = await request<BackendFindingDto>(`/api/findings/${id}`)
  const finding = mapToFinding(dto)

  return {
    finding,
    detail: {
      why: dto.description || 'Cloud resource violates security rule ' + dto.ruleId,
      impact: 'Allows unauthorized access or exposure to unrestricted internet traffic.',
      fix: dto.remediation
        ? dto.remediation.split('\n')
        : ['Restrict ingress to authorized corporate IPs', 'Follow AWS least privilege best practices'],
      controls: [dto.ruleId],
      evidence: dto.evidence
    }
  }
}

export const updateFindingStatus = async (id: string | number, status: string) => {
  return request<BackendFindingDto>(
    `/api/findings/${id}/status`,
    undefined,
    {
      method: 'PATCH',
      body: { status }
    }
  )
}
