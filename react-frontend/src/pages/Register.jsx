import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage.jsx'
import { getApiErrorMessage, registerStudent } from '../services/api.js'
import './Register.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Register() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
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
    <main className="pg-login">
      <section className="pg-login__card" aria-labelledby="register-title">
        <p className="pg-login__eyebrow">Student account</p>
        <h1 id="register-title">Create an account</h1>
        <p className="pg-login__intro">
          Registration creates a student account. Instructor access is provided separately.
        </p>

        <form className="pg-login__form" onSubmit={handleSubmit} noValidate>
          <div className="pg-login__field">
            <label htmlFor="register-name">Full name</label>
            <input
              autoComplete="name"
              id="register-name"
              maxLength={100}
              onChange={(event) => setName(event.target.value)}
              required
              value={name}
            />
          </div>
          <div className="pg-login__field">
            <label htmlFor="register-email">Email address</label>
            <input
              autoComplete="email"
              id="register-email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </div>
          <div className="pg-login__field">
            <label htmlFor="register-password">Password</label>
            <input
              autoComplete="new-password"
              id="register-password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </div>
          <div className="pg-login__field">
            <label htmlFor="register-confirm-password">Confirm password</label>
            <input
              autoComplete="new-password"
              id="register-confirm-password"
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              type="password"
              value={confirmPassword}
            />
          </div>
          <ErrorMessage message={error} />
          <button className="pg-login__submit" disabled={submitting} type="submit">
            {submitting ? 'Creating account...' : 'Create student account'}
          </button>
        </form>

        <p className="pg-register__footer">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  )
}
