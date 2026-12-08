import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage.jsx'
import { getDashboardPath, useAuth } from '../context/auth.js'
import './Login.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Login() {
  const { login, sessionMessage, clearSessionMessage } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')

    const normalizedEmail = email.trim()

    if (!normalizedEmail) {
      setErrorMessage('Enter your email address.')
      return
    }

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setErrorMessage('Enter a valid email address.')
      return
    }

    if (!password) {
      setErrorMessage('Enter your password.')
      return
    }

    setIsSubmitting(true)

    try {
      clearSessionMessage()
      const user = await login(normalizedEmail, password)
      navigate(getDashboardPath(user.role), { replace: true })
    } catch (error) {
      setErrorMessage(error.message || 'Unable to log in. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="pg-login">
      <section className="pg-login__card" aria-labelledby="login-title">
        <p className="pg-login__eyebrow">PlagiGuard workspace</p>
        <h1 id="login-title">Sign in</h1>
        <p className="pg-login__intro">
          Use your student or instructor account to continue.
        </p>
        {location.state?.message && (
          <div className="alert alert-success" role="status">
            {location.state.message}
          </div>
        )}
        {sessionMessage && (
          <div className="alert alert-warning" role="status">
            {sessionMessage}
          </div>
        )}

        <form className="pg-login__form" onSubmit={handleSubmit} noValidate>
          <div className="pg-login__field">
            <label htmlFor="login-email">Email address</label>
            <input
              autoComplete="email"
              id="login-email"
              name="email"
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              value={email}
              required
            />
          </div>

          <div className="pg-login__field">
            <label htmlFor="login-password">Password</label>
            <input
              autoComplete="current-password"
              id="login-password"
              name="password"
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              value={password}
              required
            />
          </div>

          <ErrorMessage message={errorMessage} />

          <button
            className="pg-login__submit"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="pg-register__footer">
          New student? <Link to="/register">Create an account</Link>
        </p>
      </section>
    </main>
  )
}
