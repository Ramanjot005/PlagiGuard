import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import heroShowcaseImage from '../assets/plagiguard-hero.jpg'
import ErrorMessage from '../components/ErrorMessage.jsx'
import PgIcon from '../components/PgIcon.jsx'
import { getApiErrorMessage, registerStudent } from '../services/api.js'
import './Login.css'
import './Register.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Register() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const normalizedEmail = email.trim()
    if (!name.trim()) {
      setError('Enter your name.')
      return
    }
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setError('Enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await registerStudent({
        name: name.trim(),
        email: normalizedEmail,
        password,
      })
      navigate('/login', {
        replace: true,
        state: { message: 'Student account created. Sign in to continue.' },
      })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to create the account.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="pg-auth-page">
      <div className="pg-auth-shell">
        <section className="pg-auth-visual" aria-label="PlagiGuard student workspace">
          <div>
            <div className="pg-auth-brandline">
              <span className="pg-brand-icon">
                <PgIcon name="shield" size={18} />
              </span>
              <span>PlagiGuard</span>
            </div>

            <span className="pg-auth-eyebrow">Build your workspace</span>
            <h2>Submit work clearly. Review similarity with context.</h2>
            <p>
              Create a student account to browse assignments, upload coursework, and track
              similarity analysis and instructor feedback.
            </p>

            <div className="pg-role-choice-preview">
              <div>
                <span>Student</span>
                <strong>Submit · Results · Feedback</strong>
              </div>
              <div>
                <span>Instructor</span>
                <strong>Assignments · Reports · Settings</strong>
              </div>
            </div>
          </div>

          <img
            className="pg-auth-showcase-image"
            src={heroShowcaseImage}
            alt="PlagiGuard dashboard showcase"
          />
        </section>

        <section className="pg-auth-form-panel" aria-labelledby="register-title">
          <div className="pg-auth-logo">
            <span className="pg-eyebrow">Get started</span>
            <h1 id="register-title">Create your account</h1>
            <p className="pg-auth-intro">
              Registration creates a student account. Instructor access is provided separately.
            </p>
          </div>

          <form className="pg-auth-form" onSubmit={handleSubmit} noValidate>
            <div className="pg-auth-grid-2">
              <div className="pg-auth-field">
                <label htmlFor="register-name">Full name</label>
                <input
                  autoComplete="name"
                  id="register-name"
                  maxLength={100}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your full name"
                  required
                  value={name}
                />
              </div>
              <div className="pg-auth-field">
                <label htmlFor="register-email">Email address</label>
                <input
                  autoComplete="email"
                  id="register-email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@university.edu"
                  required
                  type="email"
                  value={email}
                />
              </div>
            </div>

            <div className="pg-auth-grid-2">
              <div className="pg-auth-field">
                <label htmlFor="register-password">Password</label>
                <div className="pg-password-wrap">
                  <input
                    autoComplete="new-password"
                    id="register-password"
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    required
                    type={showPassword ? 'text' : 'password'}
                    value={password}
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

              <div className="pg-auth-field">
                <label htmlFor="register-confirm-password">Confirm password</label>
                <div className="pg-password-wrap">
                  <input
                    autoComplete="new-password"
                    id="register-confirm-password"
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Repeat password"
                    required
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                  />
                  <button
                    className="pg-password-toggle"
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                    type="button"
                  >
                    {showConfirmPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
            </div>

            <ErrorMessage message={error} />

            <button className="btn btn-primary pg-auth-submit" disabled={submitting} type="submit">
              {submitting ? 'Creating account…' : 'Create student account →'}
            </button>
          </form>

          <p className="pg-auth-switch">
            Already registered? <Link to="/login">Sign in</Link>
          </p>
        </section>
      </div>
    </main>
  )
}
