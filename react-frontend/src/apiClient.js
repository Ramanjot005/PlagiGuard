import axios from 'axios'

export const AUTH_TOKEN_KEY = 'pg_auth_token'
export const AUTH_USER_KEY = 'pg_auth_user'
export const AUTH_EXPIRED_EVENT = 'pg-auth-expired'

const DEFAULT_PROD_API_BASE_URL = 'https://plagiguard-backend-1.onrender.com/api'

function normalizeApiBaseUrl(rawUrl) {
  const trimmed = String(rawUrl || '')
    .trim()
    .replace(/\/+$/, '')
  if (!trimmed) return ''
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`
}

const rawBaseURL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? DEFAULT_PROD_API_BASE_URL : '')

const baseURL = normalizeApiBaseUrl(rawBaseURL)

if (!baseURL) {
  throw new Error('VITE_API_BASE_URL must be set in the React frontend environment.')
}

const apiClient = axios.create({ baseURL })

export function clearStoredAuth() {
  if (typeof window === 'undefined') return
  window.sessionStorage.removeItem(AUTH_TOKEN_KEY)
  window.sessionStorage.removeItem(AUTH_USER_KEY)
}

apiClient.interceptors.request.use((config) => {
  const token =
    typeof window === 'undefined'
      ? null
      : window.sessionStorage.getItem(AUTH_TOKEN_KEY)

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const requestUrl = String(error.config?.url || '')
    const isAuthAttempt =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register')

    if (status === 401 && !isAuthAttempt && typeof window !== 'undefined') {
      const hadToken = Boolean(window.sessionStorage.getItem(AUTH_TOKEN_KEY))
      clearStoredAuth()
      if (hadToken) {
        window.dispatchEvent(
          new CustomEvent(AUTH_EXPIRED_EVENT, {
            detail: {
              message:
                error.response?.data?.message ||
                'Your session has expired. Please sign in again.',
            },
          }),
        )
      }
    }

    return Promise.reject(error)
  },
)

export default apiClient
