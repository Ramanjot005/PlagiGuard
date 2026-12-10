import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import PgIcon from '../components/PgIcon.jsx'
import { useAuth } from '../context/auth.js'
import {
  fetchSubmissionDetail,
  getApiErrorMessage,
  getServerNowMs,
  saveSubmissionFeedback,
} from '../services/api.js'
import {
  buildFeedbackPayload,
  DEADLINE_PASSED_MESSAGE,
  getFeedbackStatusLabel,
  isAssignmentDeadlinePassed,
} from '../utils/workflow.js'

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

function defaultSubmissionStatus(currentStatus) {
  return currentStatus || 'submitted'
}

export default function SubmissionDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const isInstructor = user?.role === 'instructor'

  const [submission, setSubmission] = useState(null)
  const [analysis, setAnalysis] = useState(null)
  const [feedbackDetails, setFeedbackDetails] = useState(null)
  const [marks, setMarks] = useState('')
  const [grade, setGrade] = useState('')
  const [writtenFeedback, setWrittenFeedback] = useState('')
  const [improvementSuggestions, setImprovementSuggestions] = useState('')
  const [status, setStatus] = useState('submitted')
  const [loading, setLoading] = useState(true)
  const [loadedId, setLoadedId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [errorState, setErrorState] = useState(null)
  const [gradeError, setGradeError] = useState('')
  const [gradeSuccess, setGradeSuccess] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [serverNowMs, setServerNowMs] = useState(() => getServerNowMs())

  const error = errorState?.id === id ? errorState.message : ''

  useEffect(() => {
    const controller = new AbortController()

    fetchSubmissionDetail(id, { signal: controller.signal })
      .then(({ submission: sub, analysis: subAnalysis, feedbackDetails: fb }) => {
        const resolvedFb = fb || sub.feedbackDetails || null
        const resolvedMarks = resolvedFb?.marks ?? sub.marks
        setSubmission(sub)
        setAnalysis(subAnalysis)
        setFeedbackDetails(resolvedFb)
        setServerNowMs(getServerNowMs())
        setMarks(
          resolvedMarks !== null && resolvedMarks !== undefined
            ? String(resolvedMarks)
            : '',
        )
        setGrade(resolvedFb?.grade ?? sub.grade ?? '')
        setWrittenFeedback(resolvedFb?.writtenFeedback ?? sub.feedback ?? '')
        setImprovementSuggestions(resolvedFb?.improvementSuggestions ?? '')
        setStatus(defaultSubmissionStatus(sub.status))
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

  async function handleFeedbackSubmit(event) {
    event.preventDefault()
    setGradeError('')
    setGradeSuccess('')

    const cleanWritten = writtenFeedback.trim()
    if (!cleanWritten) {
      setGradeError('Written feedback is required.')
      return
    }

    const maxMarks = submission?.assignment?.maxMarks ?? 100
    const hasMarks = marks !== '' && marks !== null && marks !== undefined
    const parsedMarks = hasMarks ? Number(marks) : null

    if (hasMarks && (!Number.isFinite(parsedMarks) || parsedMarks < 0)) {
      setGradeError('Marks must be a valid non-negative number.')
      return
    }

    if (hasMarks && parsedMarks > maxMarks) {
      setGradeError(`Marks cannot exceed maximum marks (${maxMarks}).`)
      return
    }

    setSaving(true)

    try {
      const payload = buildFeedbackPayload({
        writtenFeedback: cleanWritten,
        improvementSuggestions,
        marks: hasMarks ? parsedMarks : null,
        grade,
        status,
      })
      const response = await saveSubmissionFeedback(id, payload)

      setFeedbackDetails(response.feedback)
      setSubmission((current) => ({
        ...current,
        ...(response.submission || {}),
        student: current?.student ?? response.submission?.student,
        assignment: current?.assignment ?? response.submission?.assignment,
      }))
      const savedMarks = response.feedback?.marks ?? response.submission?.marks
      setMarks(
        savedMarks !== null && savedMarks !== undefined ? String(savedMarks) : '',
      )
      setGrade(response.feedback?.grade ?? '')
      setWrittenFeedback(response.feedback?.writtenFeedback ?? cleanWritten)
      setImprovementSuggestions(response.feedback?.improvementSuggestions ?? '')
      setStatus(response.submission?.status || status)
      setGradeSuccess(response.message || 'Feedback saved successfully.')
    } catch (requestError) {
      setGradeError(getApiErrorMessage(requestError, 'Unable to save submission feedback.'))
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
  const deadlinePassed = isAssignmentDeadlinePassed(submission.assignment?.dueDate, serverNowMs)
  const feedbackStatus = getFeedbackStatusLabel(submission, feedbackDetails)
  const hasFeedback = feedbackStatus === 'Feedback Provided'
  const displayedWrittenFeedback =
    feedbackDetails?.writtenFeedback || submission.feedback || ''
  const displayedSuggestions = feedbackDetails?.improvementSuggestions || ''
  const displayedGrade = feedbackDetails?.grade || submission.grade || ''
  const feedbackTimestamp =
    feedbackDetails?.editedAt ||
    feedbackDetails?.updatedAt ||
    submission.feedbackUpdatedAt ||
    submission.markedAt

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
              <h2>{isInstructor ? 'Feedback & evaluation' : 'Instructor feedback & marks'}</h2>
              <p>
                {isInstructor
                  ? `Provide written feedback, improvement suggestions, and optional marks (0–${maxMarks}) or grade.`
                  : 'Review feedback, improvement suggestions, and marks recorded by your instructor.'}
              </p>
            </div>
            <span
              className={`pg-badge ${
                hasFeedback ? 'pg-badge--success' : 'pg-badge--warning'
              }`}
            >
              {feedbackStatus}
            </span>
          </div>

          {isInstructor ? (
            <>
              {feedbackTimestamp && (
                <p className="small text-muted mb-3">
                  {feedbackDetails?.editedAt ? 'Last edited' : 'Submitted'}:{' '}
                  <strong>{formatDate(feedbackTimestamp)}</strong>
                </p>
              )}
              {gradeError && <ErrorMessage error={gradeError} />}
              {gradeSuccess && (
                <div className="alert alert-success" role="status">
                  {gradeSuccess}
                </div>
              )}
              <form onSubmit={handleFeedbackSubmit} noValidate>
                <div className="mb-3">
                  <label className="form-label" htmlFor="grade-feedback">
                    Written feedback (required)
                  </label>
                  <textarea
                    className="form-control"
                    id="grade-feedback"
                    onChange={(event) => setWrittenFeedback(event.target.value)}
                    placeholder="Write constructive feedback for the student..."
                    required
                    rows={4}
                    value={writtenFeedback}
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label" htmlFor="feedback-suggestions">
                    Improvement suggestions
                  </label>
                  <textarea
                    className="form-control"
                    id="feedback-suggestions"
                    onChange={(event) => setImprovementSuggestions(event.target.value)}
                    placeholder="Suggest specific improvements, citations, or revisions..."
                    rows={3}
                    value={improvementSuggestions}
                  />
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-sm-6">
                    <label className="form-label" htmlFor="grade-marks">
                      Marks (optional, 0 – {maxMarks})
                    </label>
                    <input
                      className="form-control"
                      id="grade-marks"
                      max={maxMarks}
                      min={0}
                      onChange={(event) => setMarks(event.target.value)}
                      placeholder="Leave blank if ungraded"
                      step="any"
                      type="number"
                      value={marks}
                    />
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label" htmlFor="feedback-grade">
                      Grade (optional)
                    </label>
                    <input
                      className="form-control"
                      id="feedback-grade"
                      maxLength={30}
                      onChange={(event) => setGrade(event.target.value)}
                      placeholder="e.g. A, B+, Pass"
                      type="text"
                      value={grade}
                    />
                  </div>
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

                <button className="btn btn-primary w-100" disabled={saving} type="submit">
                  {saving
                    ? 'Saving feedback...'
                    : hasFeedback
                      ? 'Update feedback'
                      : 'Submit feedback'}
                </button>
              </form>
            </>
          ) : (
            <div>
              <div
                className="pg-result-box mb-3"
                style={{ gridTemplateColumns: displayedGrade ? '1fr 1fr 1fr' : '1fr 1fr' }}
              >
                <div>
                  <small>Marks</small>
                  <strong>{isGraded ? `${submission.marks} / ${maxMarks}` : 'Not assigned'}</strong>
                </div>
                {displayedGrade && (
                  <div>
                    <small>Grade</small>
                    <strong>{displayedGrade}</strong>
                  </div>
                )}
                <div>
                  <small>Status</small>
                  <strong>{submission.status || (flagged ? 'Flagged' : 'Submitted')}</strong>
                </div>
              </div>
              <div className="pg-settings-note mb-3">
                <span>✦</span>
                <div>
                  <strong>Written feedback</strong>
                  <p>{displayedWrittenFeedback || 'Your instructor has not provided feedback yet.'}</p>
                  {feedbackTimestamp && (
                    <small className="text-muted d-block mt-1">
                      {feedbackDetails?.instructor?.name
                        ? `By ${feedbackDetails.instructor.name} · `
                        : ''}
                      {feedbackDetails?.editedAt ? 'Updated ' : 'Provided '}
                      {formatDate(feedbackTimestamp)}
                    </small>
                  )}
                </div>
              </div>
              {displayedSuggestions && (
                <div className="pg-settings-note">
                  <span>↗</span>
                  <div>
                    <strong>Improvement suggestions</strong>
                    <p>{displayedSuggestions}</p>
                  </div>
                </div>
              )}
              {!isGraded && assignmentId && (
                <div className="mt-3">
                  {deadlinePassed ? (
                    <p className="text-danger small mb-0" role="status">
                      {DEADLINE_PASSED_MESSAGE}
                    </p>
                  ) : (
                    <Link className="btn btn-primary w-100" to={`/submit/${assignmentId}`}>
                      Submit new version
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
