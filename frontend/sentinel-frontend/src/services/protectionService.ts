import { request, scopeQuery, withAccountId } from './http'
import type { ProtectionConfig, Scope } from '@/types'

export const getProtection = (
  path: string,
  scope: Scope,
  accountId?: number | string | null
) => {
  const category = path.startsWith('/') ? path.slice(1) : path
  return request<ProtectionConfig>(
    withAccountId(`/api/protection/${category}${scopeQuery(scope)}`, accountId)
  )
}
