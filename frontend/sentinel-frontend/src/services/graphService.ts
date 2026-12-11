import { request, withAccountId } from './http'
import type { GraphNode } from '@/types'

export const getGraph = (accountId?: number | string | null) =>
  request<{ nodes: GraphNode[]; edges: [string, string][] }>(withAccountId('/api/graph', accountId))
