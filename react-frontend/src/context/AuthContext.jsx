import { useCallback, useEffect, useState } from 'react'
import apiClient, {
  AUTH_EXPIRED_EVENT,
  AUTH_TOKEN_KEY,
  AUTH_USER_KEY,
  clearStoredAuth,
} from '../apiClient.js'
import { AuthContext } from './auth.js'

const ACCOUNT_ROLES = ['student', 'instructor']

function isValidUser(user) {
  return (
    user !== null &&
    typeof user === 'object' &&
    typeof user.id === 'string' &&
    typeof user.name === 'string' &&
    typeof user.email === 'string' &&
    ACCOUNT_ROLES.includes(user.role)
  )
}

function readStoredSession() {
  if (typeof window === 'undefined') return null

  const token = window.sessionStorage.getItem(AUTH_TOKEN_KEY)
  const storedUser = window.sessionStorage.getItem(AUTH_USER_KEY)

  if (!token || !storedUser) {
    clearStoredAuth()
    return null
  }

  try {
    const user = JSON.parse(storedUser)

    if (!isValidUser(user)) {
      clearStoredAuth()
      return null
    }

    return { token, user }
  } catch (error) {
    console.error('Unable to restore the saved PlagiGuard session.', error)
    clearStoredAuth()
    return null
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readStoredSession)
  const [sessionMessage, setSessionMessage] = useState('')

  useEffect(() => {
    function handleAuthExpired(event) {
      clearStoredAuth()
      setSession(null)
      setSessionMessage(
        event?.detail?.message || 'Your session has expired. Please sign in again.',
      )
    }

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired)
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired)
  }, [])

  async function login(email, password) {
    let response

    try {
      response = await apiClient.post('/auth/login', {
        email: email.trim(),
        password,
      })
    } catch (error) {
      const message = error.response?.data?.message

      if (message) throw new Error(message)
      if (error.request) {
        throw new Error('Could not connect to the PlagiGuard backend.')
      }

      throw error
    }

    const payload = response.data

    if (
      payload?.success !== true ||
      typeof payload.token !== 'string' ||
      !isValidUser(payload.data)
    ) {
      throw new Error(payload?.message || 'The server returned an invalid login response.')
    }

    window.sessionStorage.setItem(AUTH_TOKEN_KEY, payload.token)
    window.sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(payload.data))
    setSessionMessage('')
    setSession({ token: payload.token, user: payload.data })

    return payload.data
  }

  const logout = useCallback(() => {
    clearStoredAuth()
    setSessionMessage('')
    setSession(null)
  }, [])

  const updateSessionUser = useCallback((partialUser) => {
    setSession((current) => {
      if (!current) return current
      const nextUser = { ...current.user, ...partialUser }
      if (!isValidUser(nextUser)) return current
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(nextUser))
      }
      return { ...current, user: nextUser }
    })
  }, [])

  const clearSessionMessage = useCallback(() => {
    setSessionMessage('')
  }, [])

  const value = {
    user: session?.user ?? null,
    token: session?.token ?? null,
    isAuthenticated: Boolean(session?.token && session?.user),
    sessionMessage,
    clearSessionMessage,
    login,
    logout,
    updateSessionUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
