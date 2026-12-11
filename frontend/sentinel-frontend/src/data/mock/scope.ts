import type { Scope } from '@/types'
import { accounts } from './accounts'
const accountEnv = Object.fromEntries(accounts.map((a) => [a.name, a.environment]))
/** 'Demo' environment and 'All' account mean no filtering. */
export function matchScope(scope: Scope, account: string, environment?: string) {
  const env = environment ?? accountEnv[account]
  if (scope.environment !== 'Demo' && env !== scope.environment) return false
  return scope.account === 'All' || account === scope.account
}
