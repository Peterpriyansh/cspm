import { request, withAccountId } from './http'
import type { Severity } from '@/types'

export interface NotificationItem {
  id: string
  title: string
  severity: Severity
  time: string
  to: string
  resource?: string
  ruleId?: string
}

export const getNotifications = async (
  accountId?: number | string | null
): Promise<NotificationItem[]> => {
  const alerts = await request<NotificationItem[]>(withAccountId('/api/alerts', accountId))
  return alerts || []
}
