import { request } from './http'

export type BackendAuditLog = {
  id: number
  action: string
  description: string
  timestamp: string
  ipAddress: string
}

export const getAuditLogs = () =>
  request<BackendAuditLog[]>(
    '/api/audit-logs',
    () => []
  )