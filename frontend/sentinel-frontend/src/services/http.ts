const API =
  (import.meta.env.VITE_API_URL as string | undefined) ??
  (import.meta.env.PROD ? '' : 'http://localhost:8080')

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
  body?: unknown
}

export async function request<T>(
  path: string,
  _mock?: () => T,
  options: RequestOptions = {}
): Promise<T> {
  const method = options.method ?? 'GET'
  const token = localStorage.getItem('cspm_token')

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }

  let res: Response
  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers,
      ...(options.body !== undefined
        ? { body: JSON.stringify(options.body) }
        : {}),
    })
  } catch {
    const targetUrl = API ? API : window.location.origin
    throw new Error(
      `Sentinel API (${targetUrl}) is unreachable. Please ensure the backend server is running and accessible.`
    )
  }

  if (res.status === 401) {
    if (!path.startsWith('/api/auth/')) {
      localStorage.removeItem('cspm_token')
      localStorage.removeItem('cspm_user')
      if (
        typeof window !== 'undefined' &&
        window.location.pathname !== '/login' &&
        window.location.pathname !== '/register' &&
        window.location.pathname !== '/'
      ) {
        window.location.href = '/login?expired=true'
      }
    }
  }

  if (!res.ok) {
    let message = `${method} ${path} failed: ${res.status}`
    try {
      const errorData = await res.json()
      if (errorData?.message) {
        message = errorData.message
      }
    } catch {
      // Keep default error message
    }
    throw new Error(message)
  }

  const contentType = res.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    return undefined as T
  }

  return res.json() as Promise<T>
}

import type { Scope } from '@/types'

export const scopeQuery = (s: Scope) =>
  `?environment=${encodeURIComponent(
    s.environment
  )}&account=${encodeURIComponent(s.account)}`

export function withAccountId(
  path: string,
  accountId?: string | number | null
): string {
  if (
    accountId === undefined ||
    accountId === null ||
    accountId === '' ||
    accountId === 'ALL'
  ) {
    return path
  }
  const sep = path.includes('?') ? '&' : '?'
  return `${path}${sep}accountId=${encodeURIComponent(String(accountId))}`
}
