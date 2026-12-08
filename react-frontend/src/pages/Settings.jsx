import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import { fetchSettings, getApiErrorMessage, updateSettings } from '../services/api.js'

const DEFAULT_SETTINGS = {
  ngramSize: 3,
  similarityThreshold: 30,
  minimumMatchingNGrams: 3,
  minimumWords: 20,
}

function toFormValues(settings) {
  return {
    ngramSize: String(settings?.ngramSize ?? DEFAULT_SETTINGS.ngramSize),
    similarityThreshold: String(
      settings?.similarityThreshold ?? DEFAULT_SETTINGS.similarityThreshold,
    ),
    minimumMatchingNGrams: String(
      settings?.minimumMatchingNGrams ?? DEFAULT_SETTINGS.minimumMatchingNGrams,
    ),
    minimumWords: String(settings?.minimumWords ?? DEFAULT_SETTINGS.minimumWords),
  }
}

export default function Settings() {
  const location = useLocation()
  const backPath = location.state?.fromReport || '/instructor'
  const backLabel = location.state?.fromReport
    ? '← Back to similarity report'
    : '← Back to instructor dashboard'

  const [savedSettings, setSavedSettings] = useState(null)
  const [values, setValues] = useState(() => toFormValues(DEFAULT_SETTINGS))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    fetchSettings({ signal: controller.signal })
      .then((data) => {
        setSavedSettings(data)
        setValues(toFormValues(data))
        setError('')
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Unable to load similarity settings.'))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [reloadKey])

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  function validatePayload() {
    const ngramSize = Number(values.ngramSize)
    const similarityThreshold = Number(values.similarityThreshold)
    const minimumMatchingNGrams = Number(values.minimumMatchingNGrams)
    const minimumWords = Number(values.minimumWords)

    if (!Number.isInteger(ngramSize) || ngramSize < 1 || ngramSize > 10) {
      return { error: 'N-gram size must be an integer between 1 and 10.' }
    }

    if (
      !Number.isFinite(similarityThreshold) ||
      similarityThreshold < 0 ||
      similarityThreshold > 100
    ) {
      return { error: 'Similarity threshold must be a number between 0 and 100.' }
    }

    if (!Number.isInteger(minimumMatchingNGrams) || minimumMatchingNGrams < 1) {
      return { error: 'Minimum matching n-grams must be an integer of at least 1.' }
    }

    if (!Number.isInteger(minimumWords) || minimumWords < 5 || minimumWords > 5000) {
      return { error: 'Minimum words must be an integer between 5 and 5000.' }
    }

    return {
      payload: {
        ngramSize,
        similarityThreshold,
        minimumMatchingNGrams,
        minimumWords,
      },
    }
  }

  async function savePayload(payload, successMessage) {
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const updated = await updateSettings(payload)
      setSavedSettings(updated)
      setValues(toFormValues(updated))
      setSuccess(successMessage)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to update similarity settings.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const validated = validatePayload()
    if (validated.error) {
      setSuccess('')
      setError(validated.error)
      return
    }

    await savePayload(
      validated.payload,
      'Settings saved and submissions recalculated successfully.',
    )
  }

  async function handleRestoreDefaults() {
    await savePayload(
      DEFAULT_SETTINGS,
      'Default similarity settings restored and submissions recalculated.',
    )
  }

  return (
    <main className="pg-page pg-narrow-page">
      <Link className="pg-back-link" to={backPath}>
        {backLabel}
      </Link>

      <div className="pg-page-heading">
        <div>
          <p className="pg-eyebrow">Instructor controls</p>
          <h1>Similarity settings</h1>
          <p>
            Configure global n-gram tokenization, flagging thresholds, and default minimum word
            requirements.
          </p>
        </div>
      </div>

      {loading && <Loading label="Loading similarity settings..." />}

      {error && !savedSettings && (
        <ErrorMessage
          error={error}
          onRetry={() => {
            setError('')
            setLoading(true)
            setReloadKey((key) => key + 1)
          }}
        />
      )}

      {!loading && savedSettings && (
        <>
          <section className="pg-stat-grid" aria-label="Active configuration">
            <div className="pg-stat-card">
              <span>N-gram size</span>
              <strong>{savedSettings.ngramSize}-gram</strong>
            </div>
            <div className="pg-stat-card">
              <span>Similarity threshold</span>
              <strong>{savedSettings.similarityThreshold}%</strong>
            </div>
            <div className="pg-stat-card">
              <span>Min matching n-grams</span>
              <strong>{savedSettings.minimumMatchingNGrams}</strong>
            </div>
            <div className="pg-stat-card">
              <span>Default minimum words</span>
              <strong>{savedSettings.minimumWords}</strong>
            </div>
          </section>

          <section className="pg-section">
            <div className="pg-section-heading">
              <div>
                <h2>Update analysis parameters</h2>
                <p>
                  Saving changes to n-gram size, threshold, or matching n-grams automatically
                  recalculates existing submissions and reports.
                </p>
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
                  <label className="form-label" htmlFor="settings-ngram-size">
                    N-gram size (1–10)
                  </label>
                  <input
                    className="form-control"
                    id="settings-ngram-size"
                    max={10}
                    min={1}
                    name="ngramSize"
                    onChange={updateField}
                    required
                    step={1}
                    type="number"
                    value={values.ngramSize}
                  />
                  <div className="form-text">
                    Number of consecutive normalized words grouped into each n-gram (default: 3).
                  </div>
                </div>

                <div className="col-md-6">
                  <label className="form-label" htmlFor="settings-min-matching">
                    Minimum matching n-grams (≥ 1)
                  </label>
                  <input
                    className="form-control"
                    id="settings-min-matching"
                    min={1}
                    name="minimumMatchingNGrams"
                    onChange={updateField}
                    required
                    step={1}
                    type="number"
                    value={values.minimumMatchingNGrams}
                  />
                  <div className="form-text">
                    Minimum shared n-grams required in addition to the percentage threshold.
                  </div>
                </div>

                <div className="col-md-6">
                  <label className="form-label" htmlFor="settings-threshold">
                    Similarity threshold (0–100%)
                  </label>
                  <div className="d-flex align-items-center gap-3">
                    <input
                      className="form-range"
                      id="settings-threshold"
                      max={100}
                      min={0}
                      name="similarityThreshold"
                      onChange={updateField}
                      step={1}
                      type="range"
                      value={Number(values.similarityThreshold) || 0}
                    />
                    <input
                      aria-label="Similarity threshold percentage"
                      className="form-control"
                      max={100}
                      min={0}
                      name="similarityThreshold"
                      onChange={updateField}
                      required
                      step="any"
                      style={{ width: '96px' }}
                      type="number"
                      value={values.similarityThreshold}
                    />
                  </div>
                  <div className="form-text">
                    Pairs meeting or exceeding this percentage and minimum n-gram count are flagged.
                  </div>
                </div>

                <div className="col-md-6">
                  <label className="form-label" htmlFor="settings-min-words">
                    Default minimum words (5–5000)
                  </label>
                  <input
                    className="form-control"
                    id="settings-min-words"
                    max={5000}
                    min={5}
                    name="minimumWords"
                    onChange={updateField}
                    required
                    step={1}
                    type="number"
                    value={values.minimumWords}
                  />
                  <div className="form-text">
                    Used whenever an assignment does not specify its own minimum word count.
                  </div>
                </div>
              </div>

              <div className="d-flex gap-2 flex-wrap mt-4">
                <button className="btn btn-primary" disabled={saving} type="submit">
                  {saving ? 'Saving & recalculating...' : 'Save settings'}
                </button>
                <button
                  className="btn btn-outline-secondary"
                  disabled={saving}
                  onClick={handleRestoreDefaults}
                  type="button"
                >
                  Restore defaults
                </button>
              </div>
            </form>
          </section>
        </>
      )}
    </main>
  )
}
