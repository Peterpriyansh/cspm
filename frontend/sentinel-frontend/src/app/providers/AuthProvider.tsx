import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'

export type AuthUser = {
  id: number
  name: string
  email: string
  role: 'ADMIN' | 'USER'
}

type AuthContextType = {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  isAdmin: boolean
  login: (token: string, user: AuthUser) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  isAuthenticated: false,
  isAdmin: false,
  login: () => {},
  logout: () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem('cspm_user')
      if (saved) return JSON.parse(saved)
    } catch {
      localStorage.removeItem('cspm_user')
    }
    return null
  })

  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('cspm_token') || null
  })

  useEffect(() => {
    if (user) {
      localStorage.setItem('cspm_user', JSON.stringify(user))
    } else {
      localStorage.removeItem('cspm_user')
    }
  }, [user])

  useEffect(() => {
    if (token) {
      localStorage.setItem('cspm_token', token)
    } else {
      localStorage.removeItem('cspm_token')
    }
  }, [token])

  const login = (newToken: string, newUser: AuthUser) => {
    localStorage.removeItem('cspm_selected_account_id')
    queryClient.clear()
    setToken(newToken)
    setUser(newUser)
    localStorage.setItem('cspm_token', newToken)
    localStorage.setItem('cspm_user', JSON.stringify(newUser))
  }

  const logout = () => {
    setToken(null)
    setUser(null)
    localStorage.removeItem('cspm_token')
    localStorage.removeItem('cspm_user')
    localStorage.removeItem('cspm_selected_account_id')
    queryClient.clear()
  }

  const isAdmin = user?.role === 'ADMIN'
  const isAuthenticated = Boolean(user && token)

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated,
        isAdmin,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
