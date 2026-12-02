import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

export function getDashboardPath(role) {
  if (role === 'student') return '/student'
  if (role === 'instructor') return '/instructor'

  throw new Error('The account has an unsupported role.')
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider.')
  }

  return context
}
