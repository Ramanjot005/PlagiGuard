import { useEffect, useState } from 'react'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import { useAuth } from '../context/auth.js'
import { fetchProfile, getApiErrorMessage, updateProfile } from '../services/api.js'

function getInitials(name) {
  const parts = String(name || 'PG')
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  if (!parts.length) return 'PG'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function formatDate(value) {
  if (!value) return 'Not available'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
}

export default function Profile() {
  const { user, updateSessionUser } = useAuth()
  const [profile, setProfile] = useState(null)
  const [name, setName] = useState(user?.name || '')
  const [profileImageUrl, setProfileImageUrl] = useState(user?.profileImageUrl || '')
  const [imageError, setImageError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    fetchProfile({ signal: controller.signal })
      .then((data) => {
        setProfile(data)
        setName(data.name || '')
        setProfileImageUrl(data.profileImageUrl || '')
        setImageError(false)
        setError('')
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Unable to load profile.'))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [reloadKey])

  function handleReset() {
    setName(profile?.name || user?.name || '')
    setProfileImageUrl(profile?.profileImageUrl || user?.profileImageUrl || '')
    setImageError(false)
    setError('')
    setSuccess('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const trimmedName = name.trim()
    const trimmedImageUrl = profileImageUrl.trim()

    if (!trimmedName) {
      setError('Display name cannot be empty.')
      return
    }

    setSaving(true)

    try {
      const updated = await updateProfile({
        name: trimmedName,
        profileImageUrl: trimmedImageUrl,
      })

      setProfile((current) => ({ ...current, ...updated }))
      setName(updated.name || trimmedName)
      setProfileImageUrl(updated.profileImageUrl ?? trimmedImageUrl)
      setImageError(false)
      updateSessionUser({
        name: updated.name || trimmedName,
        profileImageUrl: updated.profileImageUrl ?? trimmedImageUrl,
      })
      setSuccess('Profile updated successfully.')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to update profile.'))
    } finally {
      setSaving(false)
    }
  }

  const displayedProfile = profile || user
  const activeImageUrl = profileImageUrl.trim()
  const showAvatarImage = Boolean(activeImageUrl) && !imageError

  return (
    <main className="pg-page pg-narrow-page">
      <div className="pg-page-heading">
        <div>
          <p className="pg-eyebrow">{displayedProfile?.role || 'Account'} workspace</p>
          <h1>Profile</h1>
          <p>Review your account identity and update your display name or profile photo URL.</p>
        </div>
      </div>

      {loading && <Loading label="Loading your profile..." />}

      {error && !profile && (
        <ErrorMessage
          error={error}
          onRetry={() => {
            setError('')
            setLoading(true)
            setReloadKey((key) => key + 1)
          }}
        />
      )}

      {!loading && displayedProfile && (
        <>
          <section className="pg-profile-header" aria-label="Account summary">
            <div className="pg-avatar" aria-hidden="true">
              {showAvatarImage ? (
                <img
                  alt={`${displayedProfile.name} avatar`}
                  onError={() => setImageError(true)}
                  src={activeImageUrl}
                />
              ) : (
                getInitials(displayedProfile.name)
              )}
            </div>
            <div className="pg-profile-identity">
              <h2>{displayedProfile.name}</h2>
              <p className="mb-1">{displayedProfile.email}</p>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <span className="badge text-bg-primary text-capitalize">
                  {displayedProfile.role}
                </span>
                {profile?.createdAt && (
                  <small className="text-muted">
                    Member since {formatDate(profile.createdAt)}
                  </small>
                )}
              </div>
            </div>
          </section>

          <section className="pg-section">
            <div className="pg-section-heading">
              <div>
                <h2>Account details</h2>
                <p>Email and role are managed by the system and cannot be changed here.</p>
              </div>
            </div>

            {error && <ErrorMessage error={error} />}
            {success && (
              <div className="alert alert-success" role="status">
                {success}
              </div>
            )}

            <form className="pg-form-card" onSubmit={handleSubmit} noValidate>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label" htmlFor="profile-name">
                    Display name
                  </label>
                  <input
                    className="form-control"
                    id="profile-name"
                    maxLength={100}
                    onChange={(event) => setName(event.target.value)}
                    required
                    type="text"
                    value={name}
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label" htmlFor="profile-email">
                    Email address
                  </label>
                  <input
                    className="form-control"
                    disabled
                    id="profile-email"
                    readOnly
                    type="email"
                    value={displayedProfile.email || ''}
                  />
                </div>

                <div className="col-12">
                  <label className="form-label" htmlFor="profile-image-url">
                    Profile image URL (optional)
                  </label>
                  <input
                    className="form-control"
                    id="profile-image-url"
                    onChange={(event) => {
                      setImageError(false)
                      setProfileImageUrl(event.target.value)
                    }}
                    placeholder="https://example.com/avatar.png"
                    type="url"
                    value={profileImageUrl}
                  />
                  <div className="form-text">
                    Leave blank to display your initials in the profile avatar.
                  </div>
                </div>
              </div>

              <div className="d-flex gap-2 flex-wrap mt-4">
                <button className="btn btn-primary" disabled={saving} type="submit">
                  {saving ? 'Saving changes...' : 'Save profile'}
                </button>
                <button
                  className="btn btn-outline-secondary"
                  disabled={saving}
                  onClick={handleReset}
                  type="button"
                >
                  Reset
                </button>
              </div>
            </form>
          </section>
        </>
      )}
    </main>
  )
}
