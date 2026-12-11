import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ScopeProvider } from './ScopeProvider'
import { AuthProvider } from './AuthProvider'
import { ToastProvider } from '@/components/ui/Toast'

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false } } })

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <ScopeProvider>{children}</ScopeProvider>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  )
}
