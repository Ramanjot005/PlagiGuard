import { useState } from 'react'
import apiClient, { AUTH_TOKEN_KEY } from '../services/api.js'
import { AuthContext } from './auth.js'

const AUTH_USER_KEY = 'pg_auth_user'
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

function clearStoredSession() {
  if (typeof window === 'undefined') return

  window.sessionStorage.removeItem(AUTH_TOKEN_KEY)
  window.sessionStorage.removeItem(AUTH_USER_KEY)
}

function readStoredSession() {
  if (typeof window === 'undefined') return null

  const token = window.sessionStorage.getItem(AUTH_TOKEN_KEY)
  const storedUser = window.sessionStorage.getItem(AUTH_USER_KEY)

  if (!token || !storedUser) {
    clearStoredSession()
    return null
  }

  try {
    const user = JSON.parse(storedUser)

    if (!isValidUser(user)) {
      clearStoredSession()
      return null
    }

    return { token, user }
  } catch (error) {
    console.error('Unable to restore the saved PlagiGuard session.', error)
    clearStoredSession()
    return null
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readStoredSession)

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
    setSession({ token: payload.token, user: payload.data })

    return payload.data
  }

  function logout() {
    clearStoredSession()
    setSession(null)
  }

  const value = {
    user: session?.user ?? null,
    token: session?.token ?? null,
    isAuthenticated: Boolean(session?.token && session?.user),
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
