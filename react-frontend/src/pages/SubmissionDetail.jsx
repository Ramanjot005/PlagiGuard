import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import PgIcon from '../components/PgIcon.jsx'
import { useAuth } from '../context/auth.js'
import {
  fetchSubmissionDetail,
  getApiErrorMessage,
  gradeSubmission,
} from '../services/api.js'

const GRADING_STATUSES = [
  'graded',
  'Marked',
  'Needs Revision',
  'Approved',
  'submitted',
  'flagged',
]

function formatDate(value) {
  if (!value) return 'Not available'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function defaultGradeStatus(currentStatus) {
  if (currentStatus && !['submitted', 'flagged'].includes(currentStatus)) {
    return currentStatus
  }
  return 'graded'
}

export default function SubmissionDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const isInstructor = user?.role === 'instructor'

  const [submission, setSubmission] = useState(null)
  const [analysis, setAnalysis] = useState(null)
  const [marks, setMarks] = useState('')
  const [feedback, setFeedback] = useState('')
  const [status, setStatus] = useState('graded')
  const [loading, setLoading] = useState(true)
  const [loadedId, setLoadedId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [errorState, setErrorState] = useState(null)
  const [gradeError, setGradeError] = useState('')
  const [gradeSuccess, setGradeSuccess] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const error = errorState?.id === id ? errorState.message : ''

  useEffect(() => {
    const controller = new AbortController()

    fetchSubmissionDetail(id, { signal: controller.signal })
      .then(({ submission: sub, analysis: subAnalysis }) => {
        setSubmission(sub)
        setAnalysis(subAnalysis)
        setMarks(sub.marks !== null && sub.marks !== undefined ? String(sub.marks) : '')
        setFeedback(sub.feedback || '')
        setStatus(defaultGradeStatus(sub.status))
        setLoadedId(id)
        setErrorState(null)
        setGradeError('')
        setGradeSuccess('')
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setErrorState({ id, message: getApiErrorMessage(requestError) })
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [id, reloadKey])

  async function handleGradeSubmit(event) {
    event.preventDefault()
    setGradeError('')
    setGradeSuccess('')

    const maxMarks = submission?.assignment?.maxMarks ?? 100
    const parsedMarks = marks === '' ? Number.NaN : Number(marks)

    if (!Number.isFinite(parsedMarks) || parsedMarks < 0) {
      setGradeError('Marks must be a valid non-negative number.')
      return
    }

    if (parsedMarks > maxMarks) {
      setGradeError(`Marks cannot exceed maximum marks (${maxMarks}).`)
      return
    }

    setSaving(true)

    try {
      const response = await gradeSubmission(id, {
        marks: parsedMarks,
        feedback: feedback.trim(),
        status,
      })

      setSubmission((current) => ({
        ...current,
        ...response.submission,
        student: current?.student ?? response.submission.student,
        assignment: current?.assignment ?? response.submission.assignment,
      }))
      setMarks(
        response.submission.marks !== null && response.submission.marks !== undefined
          ? String(response.submission.marks)
          : String(parsedMarks),
      )
      setFeedback(response.submission.feedback ?? feedback.trim())
      setStatus(response.submission.status || status)
      setGradeSuccess(response.message || 'Marks and feedback saved successfully.')
    } catch (requestError) {
      setGradeError(getApiErrorMessage(requestError, 'Unable to save marks and feedback.'))
    } finally {
      setSaving(false)
    }
  }

  if (loading || (loadedId !== id && !error)) {
    return (
      <main className="pg-page">
        <Loading label="Loading submission details..." />
      </main>
    )
  }

  if (error && loadedId !== id) {
    const fallbackPath = isInstructor ? '/instructor' : '/student'
    return (
      <main className="pg-page">
        <ErrorMessage
          error={error}
          onRetry={() => {
            setErrorState(null)
            setLoading(true)
            setReloadKey((key) => key + 1)
          }}
        />
        <Link className="btn btn-outline-primary mt-3" to={fallbackPath}>
          Back to dashboard
        </Link>
      </main>
    )
  }

  const assignmentId = submission.assignment?._id || submission.assignment
  const maxMarks = submission.assignment?.maxMarks ?? 100
  const maxSimilarity = analysis?.maxSimilarity ?? submission.maxSimilarity ?? 0
  const flagged = analysis?.flagged ?? submission.flagged ?? false
  const matchingNGrams = analysis?.matchingNGrams ?? submission.matchingNGrams ?? []
  const topMatch = analysis?.topMatch ?? submission.topMatch ?? null
  const topMatchSubmissionId = topMatch?.submission?._id || topMatch?.submission || null
  const isGraded = submission.marks !== null && submission.marks !== undefined

  const backPath = isInstructor
    ? assignmentId
      ? `/report/${assignmentId}`
      : '/instructor'
    : '/student'
  const backLabel = isInstructor
    ? assignmentId
      ? '← Back to similarity report'
      : '← Back to instructor dashboard'
    : '← Back to student dashboard'

  return (
    <main className="pg-page">
      <Link className="pg-back-link" to={backPath}>
        {backLabel}
      </Link>

      <div className="pg-page-heading">
        <div>
          <p className="pg-eyebrow">
            {submission.assignment?.course || 'Assignment submission'}
          </p>
          <h1>{submission.assignment?.title || 'Submission detail'}</h1>
          <p>
            {submission.student?.name
              ? `Submitted by ${submission.student.name}${submission.student.email ? ` (${submission.student.email})` : ''}`
              : 'Submitted work'}
            {' · '}
            {formatDate(submission.submittedAt || submission.createdAt)}
          </p>
        </div>
        <div>
          <span
            className={`pg-badge ${flagged ? 'pg-badge--danger' : 'pg-badge--success'}`}
          >
            {submission.status || (flagged ? 'flagged' : 'submitted')}
          </span>
        </div>
      </div>

      <div className={`pg-report-alert ${flagged ? 'pg-report-alert--danger' : 'pg-report-alert--safe'}`}>
        <div className="pg-report-alert-icon">{flagged ? '!' : '✓'}</div>
        <div>
          <strong>
            {flagged ? 'Flagged for instructor review' : 'Below similarity review threshold'}
          </strong>
          <p>
            {flagged
              ? 'This submission exceeded the configured similarity threshold. Inspect the matching n-grams and submitted text below before making any academic decision.'
              : 'Similarity measures shared wording within saved submissions. Review context and feedback below.'}
          </p>
        </div>
      </div>

      <section className="pg-stat-grid" aria-label="Submission metrics">
        <div className="pg-stat-card pg-stat-card--blue">
          <div className="pg-stat-icon">
            <PgIcon name="reports" size={18} />
          </div>
          <span>Submitted file</span>
          <strong className="pg-stat-filename">
            {submission.filename || 'submission.txt'}
          </strong>
          <div className="pg-stat-foot">Uploaded or typed work</div>
        </div>
        <div className="pg-stat-card pg-stat-card--purple">
          <div className="pg-stat-icon">
            <PgIcon name="assignments" size={18} />
          </div>
          <span>Word count</span>
          <strong>{submission.wordCount ?? 0}</strong>
          <div className="pg-stat-foot">Normalized tokens</div>
        </div>
        <div className={`pg-stat-card ${flagged ? 'pg-stat-card--red' : 'pg-stat-card--green'}`}>
          <div className="pg-stat-icon">
            <PgIcon name="shield" size={18} />
          </div>
          <span>Max similarity</span>
          <strong>{Number(maxSimilarity).toFixed(1)}%</strong>
          <div className="pg-stat-foot">Highest pair overlap</div>
        </div>
        <div className="pg-stat-card pg-stat-card--green">
          <div className="pg-stat-icon">
            <PgIcon name="results" size={18} />
          </div>
          <span>Marks</span>
          <strong>{isGraded ? `${submission.marks} / ${maxMarks}` : 'Ungraded'}</strong>
          <div className="pg-stat-foot">{isGraded ? 'Recorded by instructor' : 'Awaiting grading'}</div>
        </div>
      </section>

      <section className="pg-section">
        <div className="pg-report-meta">
          <span>
            Flagged status: <strong>{flagged ? 'Flagged for review' : 'Clear'}</strong>
          </span>
          {submission.analysis?.ngramSize != null && (
            <span>
              N-gram size: <strong>{submission.analysis.ngramSize}</strong>
            </span>
          )}
          {submission.analysis?.analyzedAt && (
            <span>
              Analyzed: <strong>{formatDate(submission.analysis.analyzedAt)}</strong>
            </span>
          )}
          {topMatchSubmissionId && (
            <span>
              Top match submission:{' '}
              {isInstructor ? (
                <Link to={`/submissions/${topMatchSubmissionId}`}>
                  <code>{topMatchSubmissionId}</code>
                </Link>
              ) : (
                <strong>{Number(topMatch?.similarity ?? maxSimilarity).toFixed(1)}%</strong>
              )}
            </span>
          )}
        </div>
      </section>

      <section className="pg-section pg-section-card">
        <div className="pg-section-heading">
          <div>
            <span className="pg-eyebrow">Matching evidence</span>
            <h2>Matching n-grams ({matchingNGrams.length})</h2>
            <p>Shared word sequences identified against other student submissions.</p>
          </div>
        </div>
        {matchingNGrams.length === 0 ? (
          <div className="pg-empty-state">
            No matching n-grams were detected for this submission.
          </div>
        ) : (
          <div className="pg-ngram-list">
            {matchingNGrams.map((gram, index) => (
              <span className="pg-ngram-chip" key={`${gram}-${index}`}>
                {gram}
              </span>
            ))}
          </div>
        )}
      </section>

      <div className="pg-dashboard-grid mt-4">
        <section className="pg-section-card">
          <div className="pg-section-heading">
            <div>
              <span className="pg-eyebrow">Submission content</span>
              <h2>Submitted text</h2>
              <p>Full text evaluated by the PlagiGuard similarity engine.</p>
            </div>
          </div>
          <pre className="pg-submission-pre">
            {submission.text || 'No submission text available.'}
          </pre>
        </section>

        <section className="pg-section-card">
          <div className="pg-section-heading">
            <div>
              <span className="pg-eyebrow">Instructor review</span>
              <h2>{isInstructor ? 'Evaluation & grading' : 'Marks & instructor feedback'}</h2>
              <p>
                {isInstructor
                  ? `Assign marks (0–${maxMarks}), review status, and feedback for this student.`
                  : 'Review marks and feedback recorded by your instructor.'}
              </p>
            </div>
          </div>

          {isInstructor ? (
            <>
              {gradeError && <ErrorMessage error={gradeError} />}
              {gradeSuccess && (
                <div className="alert alert-success" role="status">
                  {gradeSuccess}
                </div>
              )}
              <form onSubmit={handleGradeSubmit} noValidate>
                <div className="mb-3">
                  <label className="form-label" htmlFor="grade-marks">
                    Marks (0 – {maxMarks})
                  </label>
                  <input
                    className="form-control"
                    id="grade-marks"
                    max={maxMarks}
                    min={0}
                    onChange={(event) => setMarks(event.target.value)}
                    required
                    step="any"
                    type="number"
                    value={marks}
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label" htmlFor="grade-status">
                    Submission status
                  </label>
                  <select
                    className="form-select"
                    id="grade-status"
                    onChange={(event) => setStatus(event.target.value)}
                    value={status}
                  >
                    {GRADING_STATUSES.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label className="form-label" htmlFor="grade-feedback">
                    Feedback
                  </label>
                  <textarea
                    className="form-control"
                    id="grade-feedback"
                    onChange={(event) => setFeedback(event.target.value)}
                    placeholder="Write constructive feedback for the student..."
                    rows={5}
                    value={feedback}
                  />
                </div>

                <button className="btn btn-primary w-100" disabled={saving} type="submit">
                  {saving ? 'Saving marks...' : 'Save marks & feedback'}
                </button>
              </form>
            </>
          ) : (
            <div>
              <div className="pg-result-box mb-3" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <div>
                  <small>Marks</small>
                  <strong>{isGraded ? `${submission.marks} / ${maxMarks}` : 'Not graded yet'}</strong>
                </div>
                <div>
                  <small>Status</small>
                  <strong>{submission.status || (flagged ? 'Flagged' : 'Submitted')}</strong>
                </div>
              </div>
              <div className="pg-settings-note">
                <span>✦</span>
                <div>
                  <strong>Instructor feedback</strong>
                  <p>{submission.feedback || 'No feedback recorded yet.'}</p>
                </div>
              </div>
              {!isGraded && assignmentId && (
                <div className="mt-3">
                  <Link className="btn btn-primary w-100" to={`/submit/${assignmentId}`}>
                    Submit new version
                  </Link>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
