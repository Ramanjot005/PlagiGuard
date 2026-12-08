import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import SubmissionForm from '../components/SubmissionForm.jsx'
import {
  fetchAssignment,
  fetchSettings,
  getApiErrorMessage,
  submitAssignment,
  submitAssignmentFile,
} from '../services/api.js'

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

  async function handleSubmit(text) {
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
    return <main className="pg-page"><Loading label="Loading assignment..." /></main>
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
        <Link className="btn btn-outline-primary mt-3" to="/assignments">Back to assignments</Link>
      </main>
    )
  }

  return (
    <main className="pg-page pg-narrow-page">
      <Link className="pg-back-link" to="/assignments">← Back to assignments</Link>
      <div className="pg-page-heading">
        <div>
          <p className="pg-eyebrow">{assignment.course}</p>
          <h1>{assignment.title}</h1>
          <p>{assignment.description || 'No additional instructions provided.'}</p>
        </div>
      </div>
      <div className="pg-assignment-detail">
        <span>Due: <strong>{formatDate(assignment.dueDate)}</strong></span>
        <span>Minimum: <strong>{minimumWords} words</strong></span>
        <span>Maximum marks: <strong>{assignment.maxMarks}</strong></span>
      </div>
      {error && <ErrorMessage className="mt-3" error={error} />}
      {success && (
        <div className="alert alert-success mt-3 d-flex align-items-center justify-content-between gap-3 flex-wrap" role="status">
          <span>
            {success}
            {submittedRecord && (
              <> · {submittedRecord.wordCount} words · Similarity: {Number(submittedRecord.maxSimilarity ?? 0).toFixed(1)}%</>
            )}
          </span>
          {submittedRecord?._id && (
            <Link className="btn btn-sm btn-success" to={`/submissions/${submittedRecord._id}`}>
              View submission
            </Link>
          )}
        </div>
      )}
      {warning && <div className="alert alert-warning mt-3" role="status">{warning}</div>}
      <section className="pg-section">
        <div className="pg-section-heading">
          <div>
            <h2>Submit your work</h2>
            <p>Type your answer or upload a PDF, DOCX, or TXT file for similarity analysis.</p>
          </div>
        </div>
        <SubmissionForm
          key={id}
          minimumWords={minimumWords}
          onFileSubmit={handleFileSubmit}
          onSubmit={handleSubmit}
          submitting={submitting}
        />
      </section>
    </main>
  )
}
