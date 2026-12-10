import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import PgIcon from '../components/PgIcon.jsx'
import SubmissionForm from '../components/SubmissionForm.jsx'
import {
  fetchAssignment,
  fetchSettings,
  getApiErrorMessage,
  getServerNowMs,
  submitAssignment,
  submitAssignmentFile,
} from '../services/api.js'
import {
  DEADLINE_PASSED_MESSAGE,
  isAssignmentDeadlinePassed,
} from '../utils/workflow.js'

function formatDate(value) {
  if (!value) return 'No deadline'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'No deadline'
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export default function SubmitAssignment() {
  const { id } = useParams()
  const [assignment, setAssignment] = useState(null)
  const [minimumWords, setMinimumWords] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadedId, setLoadedId] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [errorState, setErrorState] = useState(null)
  const [success, setSuccess] = useState('')
  const [warning, setWarning] = useState('')
  const [submittedRecord, setSubmittedRecord] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [serverNowMs, setServerNowMs] = useState(() => getServerNowMs())
  const error = errorState?.id === id ? errorState.message : ''

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      fetchAssignment(id, { signal: controller.signal }),
      fetchSettings({ signal: controller.signal }),
    ])
      .then(([assignmentData, settings]) => {
        setAssignment(assignmentData)
        setMinimumWords(assignmentData.minWords ?? settings.minimumWords)
        setServerNowMs(getServerNowMs())
        setLoadedId(id)
        setErrorState(null)
        setSuccess('')
        setWarning('')
        setSubmittedRecord(null)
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

  useEffect(() => {
    if (!assignment?.dueDate) return undefined
    const deadlineMs = new Date(assignment.dueDate).getTime()
    if (Number.isNaN(deadlineMs)) return undefined

    const remainingMs = deadlineMs - serverNowMs
    if (remainingMs <= 0) return undefined

    const delayMs = Math.min(remainingMs, 2147483647)
    const timer = window.setTimeout(() => {
      setServerNowMs(getServerNowMs())
    }, delayMs)

    return () => window.clearTimeout(timer)
  }, [assignment?.dueDate, serverNowMs])

  async function handleSubmit(text) {
    const currentServerNowMs = getServerNowMs()
    setServerNowMs(currentServerNowMs)
    if (isAssignmentDeadlinePassed(assignment?.dueDate, currentServerNowMs)) {
      setErrorState({ id, message: DEADLINE_PASSED_MESSAGE })
      return false
    }

    setSubmitting(true)
    setErrorState(null)
    setSuccess('')
    setWarning('')
    setSubmittedRecord(null)

    try {
      const response = await submitAssignment({
        assignment: id,
        filename: 'submission.txt',
        text,
      })
      setSuccess(response.message || 'Submission received successfully.')
      if (response.warning) setWarning(response.warning)
      setSubmittedRecord(response.submission || null)
      return true
    } catch (requestError) {
      setErrorState({ id, message: getApiErrorMessage(requestError) })
      return false
    } finally {
      setSubmitting(false)
    }
  }

  async function handleFileSubmit(file) {
    const currentServerNowMs = getServerNowMs()
    setServerNowMs(currentServerNowMs)
    if (isAssignmentDeadlinePassed(assignment?.dueDate, currentServerNowMs)) {
      setErrorState({ id, message: DEADLINE_PASSED_MESSAGE })
      return false
    }

    setSubmitting(true)
    setErrorState(null)
    setSuccess('')
    setWarning('')
    setSubmittedRecord(null)

    try {
      const response = await submitAssignmentFile(id, file)
      setSuccess(response.message || 'File submission received successfully.')
      if (response.warning) setWarning(response.warning)
      setSubmittedRecord(response.submission || null)
      return true
    } catch (requestError) {
      setErrorState({ id, message: getApiErrorMessage(requestError) })
      return false
    } finally {
      setSubmitting(false)
    }
  }

  if (loading || (loadedId !== id && !error)) {
    return (
      <main className="pg-page">
        <Loading label="Loading assignment..." />
      </main>
    )
  }

  if (error && loadedId !== id) {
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
        <Link className="btn btn-outline-primary mt-3" to="/assignments">
          Back to assignments
        </Link>
      </main>
    )
  }

  const similarityPct = Number(submittedRecord?.maxSimilarity ?? 0)
  const deadlinePassed = isAssignmentDeadlinePassed(assignment?.dueDate, serverNowMs)

  return (
    <main className="pg-page">
      <Link className="pg-back-link" to="/assignments">
        ← Back to assignments
      </Link>

      <div className="pg-page-heading">
        <div>
          <p className="pg-eyebrow">{assignment.course}</p>
          <h1>{assignment.title}</h1>
          <p>{assignment.description || 'No additional instructions provided.'}</p>
        </div>
        <span className="pg-chart-chip">Max marks: {assignment.maxMarks}</span>
      </div>

      <div className="pg-assignment-detail mb-3">
        <span>
          Due: <strong>{formatDate(assignment.dueDate)}</strong>
        </span>
        <span>
          Minimum: <strong>{minimumWords} words</strong>
        </span>
        <span>
          Maximum marks: <strong>{assignment.maxMarks}</strong>
        </span>
      </div>

      {deadlinePassed && (
        <div className="alert alert-danger mb-3" role="alert">
          {DEADLINE_PASSED_MESSAGE}
        </div>
      )}
      {error && <ErrorMessage className="mb-3" error={error} />}
      {success && (
        <div
          className="alert alert-success mb-3 d-flex align-items-center justify-content-between gap-3 flex-wrap"
          role="status"
        >
          <span>
            {success}
            {submittedRecord && (
              <>
                {' '}
                · {submittedRecord.wordCount} words · Similarity: {similarityPct.toFixed(1)}%
              </>
            )}
          </span>
          {submittedRecord?._id && (
            <Link className="btn btn-sm btn-primary" to={`/submissions/${submittedRecord._id}`}>
              View submission
            </Link>
          )}
        </div>
      )}
      {warning && (
        <div className="alert alert-warning mb-3" role="status">
          {warning}
        </div>
      )}

      <div className="pg-dashboard-grid">
        <section>
          <div className="pg-section-heading">
            <div>
              <span className="pg-eyebrow">Upload work</span>
              <h2>Submit your work</h2>
              <p>Type your answer or upload a PDF, DOCX, or TXT file for similarity analysis.</p>
            </div>
          </div>
          <SubmissionForm
            key={id}
            deadlinePassed={deadlinePassed}
            minimumWords={minimumWords}
            onFileSubmit={handleFileSubmit}
            onSubmit={handleSubmit}
            submitting={submitting}
          />
        </section>

        <aside className="pg-section-card">
          <span className="pg-eyebrow">Latest analysis</span>
          <h2 className="mb-3">Submission summary</h2>
          {submittedRecord ? (
            <div className="text-center">
              <div
                className="pg-orb my-3"
                style={{ '--progress': `${Math.min(100, Math.max(0, similarityPct)) * 3.6}deg` }}
              >
                <div>
                  <strong>{similarityPct.toFixed(1)}%</strong>
                  <span>similarity</span>
                </div>
              </div>
              <p className="mb-2">
                <span
                  className={`pg-badge ${
                    submittedRecord.flagged ? 'pg-badge--danger' : 'pg-badge--success'
                  }`}
                >
                  {submittedRecord.flagged ? 'Flagged for review' : 'Submitted'}
                </span>
              </p>
              <p className="small mb-3">
                {submittedRecord.wordCount ?? 0} words · {submittedRecord.filename || 'submission.txt'}
              </p>
              {submittedRecord._id && (
                <Link
                  className="btn btn-outline-primary btn-sm w-100"
                  to={`/submissions/${submittedRecord._id}`}
                >
                  Open full submission detail
                </Link>
              )}
            </div>
          ) : (
            <div className="pg-empty-state">
              <div className="mb-2 d-flex justify-content-center">
                <PgIcon name="reports" size={24} />
              </div>
              <strong>Ready for submission</strong>
              Submit your text or document to see your similarity score and word count here.
            </div>
          )}
        </aside>
      </div>
    </main>
  )
}
