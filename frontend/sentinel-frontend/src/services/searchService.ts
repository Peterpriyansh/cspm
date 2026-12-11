import { request, withAccountId } from './http'
import type { SearchResult } from '@/types'

export const globalSearch = async (
  q: string,
  accountId?: number | string | null
): Promise<SearchResult[]> => {
  if (!q || !q.trim()) return []
  const results = await request<SearchResult[]>(
    withAccountId(`/api/search?q=${encodeURIComponent(q.trim())}`, accountId)
  )
  return results || []
}
