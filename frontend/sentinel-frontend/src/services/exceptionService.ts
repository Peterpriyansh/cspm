import { request, withAccountId } from './http'

export type BackendExceptionRequest = {
  id: number
  reason: string
  status: string
  requestedAt: string
  expiresAt: string | null
  finding: {
    id: number
    title: string
    description: string
    severity: string
    status: string
    ruleId: string
    accountId?: number | null
    accountName?: string | null
  } | null
  requestedBy: {
    id: number
    email: string
    name: string
    role: string
  } | null
}

export type CreateExceptionRequest = {
  reason: string
  expiresAt: string | null
}

export const getMyExceptions = (
  findingId: number
) =>
  request<BackendExceptionRequest[]>(
    `/api/findings/${findingId}/exceptions`,
    () => []
  )

export const createException = (
  findingId: number,
  data: CreateExceptionRequest
) =>
  request<BackendExceptionRequest>(
    `/api/findings/${findingId}/exceptions`,
    () => {
      throw new Error(
        'Exception creation is unavailable in mock mode'
      )
    },
    {
      method: 'POST',
      body: data,
    }
  )

export const getExceptions = (accountId?: number | string | null) =>
  request<BackendExceptionRequest[]>(
    withAccountId('/api/exceptions', accountId),
    () => []
  )

export const getAdminExceptions = (accountId?: number | string | null) =>
  request<BackendExceptionRequest[]>(
    withAccountId('/api/admin/exceptions', accountId),
    () => []
  )

export const updateExceptionStatus = (
  exceptionId: number,
  status: 'APPROVED' | 'REJECTED'
) =>
  request<BackendExceptionRequest>(
    `/api/exceptions/${exceptionId}/status?status=${status}`,
    () => {
      throw new Error(
        'Exception status update is unavailable in mock mode'
      )
    },
    {
      method: 'PUT',
    }
  )