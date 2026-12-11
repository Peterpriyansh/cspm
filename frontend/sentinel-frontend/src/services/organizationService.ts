import { request } from './http'

export interface OrganizationMembershipDto {
  organizationId: number
  organizationName: string
  organizationSlug: string
  role: 'PLATFORM_ADMIN' | 'ORG_ADMIN' | 'SECURITY_ANALYST' | 'REMEDIATOR' | 'VIEWER'
  joinedAt: string
}

export interface OrgMemberDto {
  id: number
  userId: number
  email: string
  name: string
  role: 'PLATFORM_ADMIN' | 'ORG_ADMIN' | 'SECURITY_ANALYST' | 'REMEDIATOR' | 'VIEWER'
  joinedAt: string
}

export interface InvitationDto {
  id: number
  email: string
  role: string
  token: string
  status: 'PENDING' | 'ACCEPTED' | 'EXPIRED'
  expiresAt: string
}

export async function getMyOrganizations(): Promise<OrganizationMembershipDto[]> {
  return request<OrganizationMembershipDto[]>('/api/org/my')
}

export async function createOrganization(name: string): Promise<{ id: number; name: string; slug: string }> {
  return request('/api/org', undefined, {
    method: 'POST',
    body: { name }
  })
}

export async function getOrgMembers(orgId: number): Promise<OrgMemberDto[]> {
  return request<OrgMemberDto[]>(`/api/org/${orgId}/members`)
}

export async function updateOrgMemberRole(orgId: number, userId: number, role: string): Promise<OrgMemberDto> {
  return request<OrgMemberDto>(`/api/org/${orgId}/members`, undefined, {
    method: 'POST',
    body: { userId, role }
  })
}

export async function removeOrgMember(orgId: number, userId: number): Promise<{ message: string }> {
  return request<{ message: string }>(`/api/org/${orgId}/members/${userId}`, undefined, {
    method: 'DELETE'
  })
}

export async function inviteOrgMember(orgId: number, email: string, role: string): Promise<InvitationDto> {
  return request<InvitationDto>(`/api/org/${orgId}/invitations`, undefined, {
    method: 'POST',
    body: { email, role }
  })
}

export async function getOrgInvitations(orgId: number): Promise<InvitationDto[]> {
  return request<InvitationDto[]>(`/api/org/${orgId}/invitations`)
}

export async function acceptInvitation(token: string): Promise<{ message: string }> {
  return request<{ message: string }>(`/api/org/invitations/${token}/accept`, undefined, {
    method: 'POST'
  })
}
