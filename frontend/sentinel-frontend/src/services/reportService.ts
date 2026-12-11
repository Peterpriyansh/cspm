import { request, withAccountId } from './http'
import type { Report } from '@/types'

export interface ReportItem extends Report {
  details?: Record<string, unknown>
}

export const getReports = (accountId?: number | string | null) =>
  request<{ reports: ReportItem[]; types: string[] }>(withAccountId('/api/reports', accountId))

export const generateReport = (type: string, accountId?: number | string | null) =>
  request<ReportItem>(withAccountId('/api/reports/generate', accountId), undefined, {
    method: 'POST',
    body: { type }
  })
