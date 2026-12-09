import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import authShowcaseImage from '../assets/plagiguard-auth.jpg'
import ErrorMessage from '../components/ErrorMessage.jsx'
import PgIcon from '../components/PgIcon.jsx'
import { getDashboardPath, useAuth } from '../context/auth.js'
import './Login.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Login() {
  const { login, sessionMessage, clearSessionMessage } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
    <main className="pg-auth-page">
      <div className="pg-auth-shell">
        <section className="pg-auth-visual" aria-label="PlagiGuard overview">
          <div>
            <div className="pg-auth-brandline">
              <span className="pg-brand-icon">
                <PgIcon name="shield" size={18} />
              </span>
              <span>PlagiGuard</span>
            </div>

            <span className="pg-auth-eyebrow">Academic integrity workspace</span>
            <h2>Check your work. Understand the result. Submit with confidence.</h2>
            <p>
              One calm workspace for students, researchers and instructors — with transparent
              similarity analysis and human review.
            </p>

            <div className="pg-auth-proof-grid">
              <div>
                <strong>Tokenization</strong>
                <span>Normalize text consistently</span>
              </div>
              <div>
                <strong>N-grams</strong>
                <span>Find repeated phrasing</span>
              </div>
              <div>
                <strong>Jaccard</strong>
                <span>Measure shared language</span>
              </div>
              <div>
                <strong>Review</strong>
                <span>Keep context in the loop</span>
              </div>
            </div>
          </div>

          <img
            className="pg-auth-showcase-image"
            src={authShowcaseImage}
            alt="PlagiGuard academic integrity workspace preview"
          />
        </section>

        <section className="pg-auth-form-panel" aria-labelledby="login-title">
          <div className="pg-auth-logo">
            <span className="pg-eyebrow">Welcome back</span>
            <h1 id="login-title">Sign in to your workspace</h1>
            <p className="pg-auth-intro">
              Use your student or instructor account to continue.
            </p>
          </div>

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

          <form className="pg-auth-form" onSubmit={handleSubmit} noValidate>
            <div className="pg-auth-field">
              <label htmlFor="login-email">Email address</label>
              <input
                autoComplete="email"
                id="login-email"
                name="email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@university.edu"
                type="email"
                value={email}
                required
              />
            </div>

            <div className="pg-auth-field">
              <label htmlFor="login-password">Password</label>
              <div className="pg-password-wrap">
                <input
                  autoComplete="current-password"
                  id="login-password"
                  name="password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  required
                />
                <button
                  className="pg-password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  type="button"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <ErrorMessage message={errorMessage} />

            <button
              className="btn btn-primary pg-auth-submit"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Signing in…' : 'Sign in →'}
            </button>
          </form>

          <p className="pg-auth-switch">
            New to PlagiGuard? <Link to="/register">Create your account</Link>
          </p>
        </section>
      </div>
    </main>
  )
}
