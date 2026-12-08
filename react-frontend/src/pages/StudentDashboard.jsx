import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AssignmentCard from '../components/AssignmentCard.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import { useAuth } from '../context/auth.js'
import { fetchAssignments, fetchMySubmissions, getApiErrorMessage } from '../services/api.js'

export default function StudentDashboard() {
  const { user } = useAuth()
  const [assignments, setAssignments] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      fetchAssignments({ signal: controller.signal }),
      fetchMySubmissions({ signal: controller.signal }),
    ])
      .then(([assignmentList, submissionList]) => {
        setAssignments(assignmentList)
        setSubmissions(submissionList)
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(getApiErrorMessage(requestError))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [reloadKey])

  const submittedIds = new Set(
    submissions.map((submission) => submission.assignment?._id).filter(Boolean),
  )
  const availableAssignments = assignments.filter(
    (assignment) => !submittedIds.has(assignment._id),
  )

  function retry() {
    setError('')
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  return (
    <main className="pg-page">
      <div className="pg-page-heading">
        <div>
          <p className="pg-eyebrow">Student workspace</p>
          <h1>Welcome, {user.name}</h1>
          <p>Review your assignments and submit your work before the deadline.</p>
        </div>
        <Link className="btn btn-primary" to="/assignments">Browse assignments</Link>
      </div>

      <section className="pg-stat-grid" aria-label="Your work at a glance">
        <div className="pg-stat-card">
          <span>Available assignments</span>
          <strong>{loading ? '—' : availableAssignments.length}</strong>
        </div>
        <div className="pg-stat-card">
          <span>Your submissions</span>
          <strong>{loading ? '—' : submissions.length}</strong>
        </div>
      </section>

      <section className="pg-section">
        <div className="pg-section-heading">
          <div>
            <h2>Available assignments</h2>
            <p>Choose an assignment to read the instructions and submit your work.</p>
          </div>
          <Link to="/assignments">View all</Link>
        </div>

        {loading && <Loading label="Loading your assignments..." />}
        {error && (
          <ErrorMessage
            error={error}
            onRetry={retry}
          />
        )}
        {!loading && !error && availableAssignments.length === 0 && (
          <div className="pg-empty-state">You have no new assignments right now.</div>
        )}
        {!loading && !error && availableAssignments.length > 0 && (
          <div className="row g-3">
            {availableAssignments.slice(0, 3).map((assignment) => (
              <div className="col-md-6 col-xl-4" key={assignment._id}>
                <AssignmentCard
                  actionTo={`/submit/${assignment._id}`}
                  assignment={assignment}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="pg-section">
        <div className="pg-section-heading">
          <div>
            <h2>Recent submissions</h2>
            <p>Submission status returned by PlagiGuard.</p>
          </div>
        </div>
        {loading && <Loading label="Loading your submissions..." />}
        {!loading && !error && submissions.length === 0 && (
          <div className="pg-empty-state">Your submitted assignments will appear here.</div>
        )}
        {!loading && !error && submissions.length > 0 && (
          <div className="pg-submission-list">
            {submissions.slice(0, 5).map((submission) => (
              <article className="pg-submission-row" key={submission._id}>
                <div>
                  <strong>{submission.assignment?.title || 'Assignment'}</strong>
                  <span>
                    {submission.assignment?.course || 'Course not provided'}
                    {submission.marks !== null && submission.marks !== undefined
                      ? ` · Marks: ${submission.marks}/${submission.assignment?.maxMarks ?? 100}`
                      : ' · Ungraded'}
                  </span>
                  {submission.feedback && (
                    <span className="text-dark">Feedback: {submission.feedback}</span>
                  )}
                </div>
                <div className="pg-submission-status">
                  <span className={`badge ${submission.flagged ? 'text-bg-danger' : 'text-bg-success'}`}>
                    {submission.status || (submission.flagged ? 'Flagged' : 'Submitted')}
                  </span>
                  <span>{Number(submission.maxSimilarity ?? 0).toFixed(1)}% similarity</span>
                  <span>{submission.wordCount ?? 0} words</span>
                  <Link className="btn btn-sm btn-outline-primary" to={`/submissions/${submission._id}`}>
                    View
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
