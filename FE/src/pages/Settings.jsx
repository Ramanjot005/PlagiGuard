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
    <main className="pg-page">
      <Link className="pg-back-link" to={backPath}>
        {backLabel}
      </Link>

      <section className="pg-settings-hero">
        <div>
          <span className="pg-eyebrow">Control center</span>
          <h1>Analysis Settings</h1>
          <p>
            Configure global n-gram tokenization, flagging thresholds, and default minimum word
            requirements across student coursework.
          </p>
        </div>
        <div className="pg-settings-engine-badge">
          <span className="pg-engine-dot" />
          <div>
            <strong>Jaccard + n-gram</strong>
            <small>Backend similarity analysis</small>
          </div>
        </div>
      </section>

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
        <div className="pg-settings-layout">
          <section className="pg-section-card">
            <div className="pg-section-heading">
              <div>
                <span className="pg-eyebrow">Rules</span>
                <h2>Comparison settings</h2>
                <p>
                  Saving changes automatically recalculates existing submissions and reports.
                </p>
              </div>
            </div>

            {error && <ErrorMessage error={error} />}
            {success && (
              <div className="alert alert-success" role="status">
                {success}
              </div>
            )}

            <form className="pg-form-card border-0 p-0 shadow-none" onSubmit={handleSubmit} noValidate>
              <div className="pg-setting-control">
                <div className="pg-setting-copy">
                  <div className="pg-setting-icon">#</div>
                  <div>
                    <h3>N-Gram size (1–10)</h3>
                    <p>Number of consecutive normalized words grouped into each n-gram.</p>
                  </div>
                </div>
                <div className="pg-setting-input-wrap">
                  <input
                    aria-label="N-gram size"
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
                </div>
              </div>

              <div className="pg-setting-control">
                <div className="pg-setting-copy">
                  <div className="pg-setting-icon">∩</div>
                  <div>
                    <h3>Minimum matching n-grams (≥ 1)</h3>
                    <p>Minimum shared n-grams required in addition to the percentage threshold.</p>
                  </div>
                </div>
                <div className="pg-setting-input-wrap">
                  <input
                    aria-label="Minimum matching n-grams"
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
                </div>
              </div>

              <div className="pg-setting-control">
                <div className="pg-setting-copy">
                  <div className="pg-setting-icon">%</div>
                  <div>
                    <h3>Similarity threshold (0–100%)</h3>
                    <p>Pairs meeting or exceeding this percentage and n-gram count are flagged.</p>
                  </div>
                </div>
                <div className="pg-range-panel">
                  <div className="pg-range-value">
                    <strong>{Number(values.similarityThreshold) || 0}%</strong>
                    <input
                      aria-label="Similarity threshold percentage"
                      className="form-control"
                      max={100}
                      min={0}
                      name="similarityThreshold"
                      onChange={updateField}
                      required
                      step="any"
                      style={{ width: '88px' }}
                      type="number"
                      value={values.similarityThreshold}
                    />
                  </div>
                  <input
                    aria-label="Similarity threshold slider"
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
                  <div className="pg-threshold-scale">
                    <span>0%</span>
                    <span>50%</span>
                    <span>100%</span>
                  </div>
                </div>
              </div>

              <div className="pg-setting-control">
                <div className="pg-setting-copy">
                  <div className="pg-setting-icon">Aa</div>
                  <div>
                    <h3>Default minimum words (5–5000)</h3>
                    <p>Used whenever an assignment does not specify its own minimum word count.</p>
                  </div>
                </div>
                <div className="pg-setting-input-wrap">
                  <input
                    aria-label="Default minimum words"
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
                </div>
              </div>

              <div className="pg-settings-note">
                <span>ⓘ</span>
                <div>
                  <strong>Instructor-only setting</strong>
                  <p>Changes are saved to the server and applied across student coursework.</p>
                </div>
              </div>

              <div className="d-flex gap-2 flex-wrap mt-3">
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

          <aside className="pg-settings-side">
            <section className="pg-section-card">
              <span className="pg-eyebrow">Current profile</span>
              <div className="pg-setting-stat">
                <strong>{values.ngramSize}-gram</strong>
                <span>Grouping</span>
              </div>
              <div className="pg-setting-stat">
                <strong>{values.similarityThreshold}%</strong>
                <span>Flag threshold</span>
              </div>
              <div className="pg-setting-stat">
                <strong>{values.minimumMatchingNGrams}</strong>
                <span>Min matching n-grams</span>
              </div>
              <div className="pg-setting-stat">
                <strong>{values.minimumWords}</strong>
                <span>Minimum words</span>
              </div>
            </section>

            <section className="pg-section-card">
              <span className="pg-eyebrow">Guidance</span>
              <h2 className="mb-2">Practical defaults</h2>
              <p className="small mb-0">
                Use 3-grams for a balanced comparison. Keep the threshold aligned with your
                institution&apos;s review policy rather than treating one score as proof by itself.
              </p>
            </section>
          </aside>
        </div>
      )}
    </main>
  )
}
