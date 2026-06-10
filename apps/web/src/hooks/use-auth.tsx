import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../lib/api-client.ts'

interface User {
  id: string
  email: string
  name: string
  role: string
}

interface AuthContextValue {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
  isSetup: boolean | null
  setup: (email: string, name: string, password: string) => Promise<User>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }): React.ReactElement {
  const queryClient = useQueryClient()
  const [isSetup, setIsSetup] = useState<boolean | null>(null)

  const { data: sessionData, isLoading } = useQuery({
    queryKey: ['auth', 'session'],
    queryFn: async () => {
      const res = await api.get<User>('/api/v1/auth/session')
      if (res.ok) return res.data
      return null
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  })

  const user = sessionData ?? null

  useEffect(() => {
    if (!isLoading && !user) {
      api
        .get<{ hasUsers: boolean }>('/api/v1/auth/check-setup')
        .then((res) => {
          if (res.ok) setIsSetup(res.data.hasUsers)
          else setIsSetup(null)
        })
        .catch(() => setIsSetup(null))
    }
  }, [isLoading, user])

  const loginMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const res = await api.post<User>('/api/v1/auth/login', { email, password })
      if (!res.ok) throw new Error(res.error.message)
      return res.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['auth', 'session'], data)
    },
  })

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await api.post('/api/v1/auth/logout')
    },
    onSuccess: () => {
      queryClient.setQueryData(['auth', 'session'], null)
      queryClient.clear()
    },
  })

  const setupMutation = useMutation({
    mutationFn: async (params: { email: string; name: string; password: string }) => {
      const res = await api.post<User>('/api/v1/auth/setup', params)
      if (!res.ok) throw new Error(res.error.message)
      return res.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['auth', 'session'], data)
      setIsSetup(true)
    },
  })

  const login = useCallback(
    (email: string, password: string) => loginMutation.mutateAsync({ email, password }),
    [loginMutation],
  )

  const logout = useCallback(() => logoutMutation.mutateAsync(), [logoutMutation])

  const setup = useCallback(
    (email: string, name: string, password: string) =>
      setupMutation.mutateAsync({ email, name, password }),
    [setupMutation],
  )

  const contextValue: AuthContextValue = {
    user,
    isLoading,
    isAuthenticated: user !== null,
    login,
    logout,
    isSetup,
    setup,
  }

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
