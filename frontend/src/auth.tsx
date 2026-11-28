import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

const hostname = globalThis.location?.hostname
const localApiHost = hostname === '127.0.0.1' ? '127.0.0.1' : 'localhost'
const publishedHosts = ['www.ofertech.com.br', 'ofertech.com.br', 'ofertech.vercel.app']
// All published hosts use the Vercel rewrite so the refresh cookie stays first-party.
const API_URL = (hostname && publishedHosts.includes(hostname) ? '/api'
  : import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : `http://${localApiHost}:8000/api`)).replace(/\/+$/, '')

const pendingLogoutKey = 'ofertech.pendingLogout'

function pendingLogout(value?: boolean) {
  try {
    if (value === true) globalThis.localStorage.setItem(pendingLogoutKey, '1')
    if (value === false) globalThis.localStorage.removeItem(pendingLogoutKey)
    return globalThis.localStorage.getItem(pendingLogoutKey) === '1'
  } catch {
    return false
  }
}

function accessExpiry(token: string) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { exp } = JSON.parse(atob(payload))
    return typeof exp === 'number' && Number.isFinite(exp) ? exp * 1000 : null
  } catch {
    return null
  }
}

export type AuthUser = {
  id: number
  username: string
  email: string
  name: string
  commercial_admin?: boolean
  profile: {
    company: string
    phone: string
    plan: string
    plan_name?: string
    dark_mode: boolean
  }
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

export function canRetryApiRequest(reason: unknown) {
  return reason instanceof TypeError || reason instanceof SyntaxError
    || (reason instanceof ApiError && (reason.status === 0 || (reason.status >= 200 && reason.status < 300)))
}

function errorMessage(payload: unknown): string {
  if (typeof payload === 'string') return payload
  if (payload && typeof payload === 'object') {
    const values = Object.values(payload).flatMap(value =>
      Array.isArray(value) ? value : [value],
    )
    const messages = values.filter((value): value is string => typeof value === 'string')
    if (messages.length) return messages.join(' ')
  }
  return 'Não foi possível concluir a solicitação. Tente novamente.'
}

async function fetchApi(path: string, init: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(`${API_URL}/${path}`, init)
  } catch {
    throw new ApiError('Não foi possível conectar à Ofertech. Verifique sua conexão e tente novamente.', 0)
  }
  if (response.status >= 500) {
    throw new ApiError('O servidor da Ofertech está indisponível no momento. Tente novamente em instantes.', response.status)
  }
  if (path === 'auth/login/' && response.status === 401) {
    throw new ApiError('E-mail ou senha inválidos.', 401)
  }
  return response
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; accessToken?: string; signal?: AbortSignal } = {},
): Promise<T> {
  const isUpload = options.body instanceof FormData
  const response = await fetchApi(path, {
    method: options.method ?? 'GET',
    ...(options.signal ? { signal: options.signal } : {}),
    credentials: 'include',
    headers: {
      ...(options.body === undefined || isUpload ? {} : { 'Content-Type': 'application/json' }),
      ...(options.accessToken ? { Authorization: `Bearer ${options.accessToken}` } : {}),
    },
    ...(options.body === undefined ? {} : { body: isUpload ? options.body as FormData : JSON.stringify(options.body) }),
  })

  if (response.status === 204 || response.status === 205) return undefined as T
  const payload: unknown = await response.json().catch((reason: unknown) => {
    if (!(reason instanceof SyntaxError)) throw reason
    throw new ApiError(`O servidor respondeu em um formato inesperado (HTTP ${response.status}). Tente novamente em instantes.`, response.status)
  })
  if (!response.ok) throw new ApiError(errorMessage(payload), response.status)
  return payload as T
}

export async function apiUpload<T>(
  path: string,
  file: File,
  accessToken: string,
): Promise<T> {
  const form = new FormData()
  form.append('file', file)
  return apiRequest<T>(path, {
    method: 'POST',
    accessToken,
    body: form,
  })
}

export async function apiBlobRequest(path: string, accessToken: string): Promise<Blob> {
  const response = await fetchApi(path, {
    credentials: 'include',
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!response.ok) {
    let payload: unknown = null
    try {
      payload = await response.json()
    } catch {
      payload = null
    }
    throw new ApiError(errorMessage(payload), response.status)
  }
  return response.blob()
}

type AuthContextValue = {
  user: AuthUser | null
  accessToken: string | null
  loading: boolean
  error: string | null
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  clearSession: () => void
  syncPlan: (plan: { code: string; name: string }, token: string) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const sessionRevision = useRef(0)
  const sessionToken = useRef<string | null>(null)
  const refreshRequest = useRef<Promise<{ access: string }> | null>(null)
  const logoutRequest = useRef<Promise<void> | null>(null)
  const refresh = useCallback(() => {
    refreshRequest.current ??= apiRequest<{ access: string }>('auth/refresh/', { method: 'POST' })
      .finally(() => { refreshRequest.current = null })
    return refreshRequest.current
  }, [])
  const clearSession = useCallback(() => {
    sessionRevision.current += 1
    sessionToken.current = null
    setAccessToken(null)
    setUser(null)
  }, [])
  const revokeSession = useCallback(() => {
    logoutRequest.current ??= (async () => {
      await refreshRequest.current?.catch(() => undefined)
      await apiRequest('auth/logout/', { method: 'POST' })
      pendingLogout(false)
    })().finally(() => { logoutRequest.current = null })
    return logoutRequest.current
  }, [])
  const syncPlan = useCallback(({ code, name }: { code: string; name: string }, token: string) => {
    setUser(current => current && sessionToken.current === token && (current.profile.plan !== code || current.profile.plan_name !== name)
      ? { ...current, profile: { ...current.profile, plan: code, plan_name: name } }
      : current)
  }, [])

  useEffect(() => {
    let active = true
    const revision = sessionRevision.current
    const restoreSession = async () => {
      try {
        if (pendingLogout()) {
          await revokeSession()
          return
        }
        const tokens = await refresh()
        const currentUser = await apiRequest<AuthUser>('auth/me/', { accessToken: tokens.access })
        if (active && revision === sessionRevision.current) {
          sessionToken.current = tokens.access
          setAccessToken(tokens.access)
          setUser(currentUser)
        }
      } catch (reason) {
        if (active && revision === sessionRevision.current && (!(reason instanceof ApiError) || reason.status !== 401)) {
          setError(reason instanceof Error ? reason.message : 'Erro ao restaurar a sessão.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void restoreSession()
    return () => {
      active = false
    }
  }, [refresh, revokeSession])

  useEffect(() => {
    const expiresAt = accessToken && accessExpiry(accessToken)
    if (!expiresAt) return
    let active = true
    const revision = sessionRevision.current
    let timer: ReturnType<typeof setTimeout>
    const renew = async () => {
      try {
        const tokens = await refresh()
        if (!active || revision !== sessionRevision.current) return
        sessionToken.current = tokens.access
        setAccessToken(tokens.access)
      } catch (reason) {
        if (!active || revision !== sessionRevision.current) return
        if (reason instanceof ApiError && reason.status === 401) clearSession()
        else timer = setTimeout(renew, 15_000)
      }
    }
    timer = setTimeout(renew, Math.max(0, expiresAt - Date.now() - 60_000))
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [accessToken, clearSession, refresh])

  const establishSession = async (access: string) => {
    const currentUser = await apiRequest<AuthUser>('auth/me/', { accessToken: access })
    sessionToken.current = access
    setAccessToken(access)
    setUser(currentUser)
    if (pendingLogout()) pendingLogout(false)
  }

  const authenticate = async (email: string, password: string) => {
    setError(null)
    await logoutRequest.current?.catch(() => undefined)
    await refreshRequest.current?.catch(() => undefined)
    const tokens = await apiRequest<{ access: string }>('auth/login/', {
      method: 'POST',
      body: { username: email.trim().toLowerCase(), password },
    })
    await establishSession(tokens.access)
  }

  const login = async (email: string, password: string) => {
    await authenticate(email, password)
  }

  const register = async (name: string, email: string, password: string) => {
    setError(null)
    await logoutRequest.current?.catch(() => undefined)
    await refreshRequest.current?.catch(() => undefined)
    const tokens = await apiRequest<{ access: string }>('auth/register/', {
      method: 'POST',
      body: { name, email, password },
    })
    await establishSession(tokens.access)
  }

  const logout = async () => {
    setError(null)
    pendingLogout(true)
    clearSession()
    try {
      await revokeSession()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível encerrar a sessão.')
    }
  }

  const value = { user, accessToken, loading, error, login, register, logout, clearSession, syncPlan }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth deve ser usado dentro de AuthProvider.')
  return context
}

export function getErrorMessage(reason: unknown) {
  return reason instanceof Error ? reason.message : 'Não foi possível concluir a solicitação.'
}
