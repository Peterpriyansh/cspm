import { useScope } from '@/app/providers/ScopeProvider'
import { ENVIRONMENTS } from '@/utils/scope'

export function ScopeSelectors() {
  const { scope, setScope, accounts, selectedAccountId, selectAccount } = useScope()
  return (
    <>
      <select aria-label="Environment" value={scope.environment} onChange={(e) => setScope({ ...scope, environment: e.target.value })}>
        {ENVIRONMENTS.map((e) => <option key={e} value={e}>{e === 'Demo' ? 'Demo (all environments)' : e}</option>)}
      </select>
      <select
        aria-label="Cloud account"
        value={selectedAccountId ?? ''}
        onChange={(e) => selectAccount(e.target.value || null)}
        disabled={accounts.length === 0}
      >
        {accounts.length === 0 ? (
          <option value="">No AWS accounts</option>
        ) : (
          accounts.map((a) => (
            <option key={a.id} value={String(a.id)}>
              {a.accountName || a.name || a.accountIdentifier} ({a.accountIdentifier}) · {a.status || 'CONNECTED'}
            </option>
          ))
        )}
      </select>
    </>
  )
}
