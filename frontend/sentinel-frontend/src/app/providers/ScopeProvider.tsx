import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Scope } from '@/types'
import { ALL_SCOPE } from '@/utils/scope'
import { getAccounts, type CloudAccount } from '@/services/accountService'
import { useAuth } from './AuthProvider'

const SELECTED_ACCOUNT_STORAGE_KEY = 'cspm_selected_account_id'

const ACCOUNT_SCOPED_QUERY_KEYS = [
  'dashboard',
  'assets',
  'findings',
  'finding',
  'risk-overview',
  'security-policies',
  'remediation',
  'reports',
  'trends',
  'scan-history-list',
  'scan-resources',
  'aws-connection',
  'graph',
  'protection',
  'alerts',
  'notifications',
  'search',
  'exceptions',
  'admin-exceptions',
]

interface Ctx {
  scope: Scope
  setScope: (s: Scope) => void
  accounts: CloudAccount[]
  activeAccount: CloudAccount | null
  selectedAccountId: string | null
  selectAccount: (accountId: string | number | null) => void
  invalidateAccountData: () => void
}

const ScopeContext = createContext<Ctx>({
  scope: ALL_SCOPE,
  setScope: () => undefined,
  accounts: [],
  activeAccount: null,
  selectedAccountId: null,
  selectAccount: () => undefined,
  invalidateAccountData: () => undefined,
})

// eslint-disable-next-line react-refresh/only-export-components
export const useScope = () => useContext(ScopeContext)

function pickDefaultAccount(accounts: CloudAccount[]): CloudAccount | null {
  if (!accounts.length) return null
  const connected = accounts
    .filter((a) => (a.status || '').toUpperCase() === 'CONNECTED')
    .sort((a, b) => {
      const ta = a.lastValidatedAt ? new Date(a.lastValidatedAt).getTime() : 0
      const tb = b.lastValidatedAt ? new Date(b.lastValidatedAt).getTime() : 0
      if (tb !== ta) return tb - ta
      return Number(b.id) - Number(a.id)
    })
  return connected[0] ?? accounts[0]
}

export function ScopeProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, user } = useAuth()
  const queryClient = useQueryClient()

  const [scope, setScope] = useState<Scope>(ALL_SCOPE)
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SELECTED_ACCOUNT_STORAGE_KEY)
    } catch {
      return null
    }
  })

  const { data: accounts = [] } = useQuery<CloudAccount[]>({
    queryKey: ['accounts'],
    queryFn: () => getAccounts(),
    enabled: isAuthenticated,
  })

  // Clear selected account on logout / user switch
  useEffect(() => {
    if (!isAuthenticated) {
      setSelectedAccountId(null)
      setScope(ALL_SCOPE)
      try {
        localStorage.removeItem(SELECTED_ACCOUNT_STORAGE_KEY)
      } catch {
        // Ignore storage error
      }
    }
  }, [isAuthenticated, user?.id])

  // Reconcile selected account against user's actual backend accounts
  useEffect(() => {
    if (!isAuthenticated) return
    if (accounts.length === 0) {
      if (selectedAccountId !== null) {
        setSelectedAccountId(null)
        try {
          localStorage.removeItem(SELECTED_ACCOUNT_STORAGE_KEY)
        } catch {
          // Ignore storage error
        }
      }
      return
    }

    const match = selectedAccountId
      ? accounts.find((a) => String(a.id) === String(selectedAccountId))
      : undefined

    if (!match) {
      const def = pickDefaultAccount(accounts)
      const nextId = def ? String(def.id) : null
      setSelectedAccountId(nextId)
      if (nextId) {
        try {
          localStorage.setItem(SELECTED_ACCOUNT_STORAGE_KEY, nextId)
        } catch {
          // Ignore storage error
        }
      }
      if (def) {
        setScope((prev) => ({
          ...prev,
          account: def.accountName || def.name || def.accountIdentifier,
        }))
      }
    } else {
      const label = match.accountName || match.name || match.accountIdentifier
      setScope((prev) => (prev.account === label ? prev : { ...prev, account: label }))
    }
  }, [accounts, isAuthenticated, selectedAccountId])

  const invalidateAccountData = useCallback(() => {
    for (const key of ACCOUNT_SCOPED_QUERY_KEYS) {
      queryClient.invalidateQueries({ queryKey: [key] })
    }
  }, [queryClient])

  const selectAccount = useCallback(
    (accountId: string | number | null) => {
      const nextId =
        accountId !== undefined && accountId !== null && accountId !== '' && accountId !== 'ALL'
          ? String(accountId)
          : null

      setSelectedAccountId(nextId)
      try {
        if (nextId) {
          localStorage.setItem(SELECTED_ACCOUNT_STORAGE_KEY, nextId)
        } else {
          localStorage.removeItem(SELECTED_ACCOUNT_STORAGE_KEY)
        }
      } catch {
        // Ignore storage error
      }

      const matched = nextId ? accounts.find((a) => String(a.id) === nextId) : undefined
      setScope((prev) => ({
        ...prev,
        account: matched ? matched.accountName || matched.name || matched.accountIdentifier : 'All',
      }))

      for (const key of ACCOUNT_SCOPED_QUERY_KEYS) {
        queryClient.removeQueries({ queryKey: [key] })
      }
      invalidateAccountData()
    },
    [accounts, invalidateAccountData, queryClient]
  )

  const activeAccount = useMemo(() => {
    if (!accounts.length) return null
    if (selectedAccountId) {
      return accounts.find((a) => String(a.id) === String(selectedAccountId)) ?? pickDefaultAccount(accounts)
    }
    return pickDefaultAccount(accounts)
  }, [accounts, selectedAccountId])

  const value = useMemo(
    () => ({
      scope,
      setScope,
      accounts,
      activeAccount,
      selectedAccountId: activeAccount ? String(activeAccount.id) : selectedAccountId,
      selectAccount,
      invalidateAccountData,
    }),
    [scope, accounts, activeAccount, selectedAccountId, selectAccount, invalidateAccountData]
  )

  return <ScopeContext.Provider value={value}>{children}</ScopeContext.Provider>
}
