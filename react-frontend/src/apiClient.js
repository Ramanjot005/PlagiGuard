import axios from 'axios'

export const AUTH_TOKEN_KEY = 'pg_auth_token'

const baseURL = import.meta.env.VITE_API_BASE_URL

if (!baseURL) {
  throw new Error('VITE_API_BASE_URL must be set in the React frontend environment.')
}

const apiClient = axios.create({ baseURL })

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

export default apiClient
