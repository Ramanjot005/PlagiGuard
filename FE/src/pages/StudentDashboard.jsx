import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AssignmentCard from '../components/AssignmentCard.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import PgIcon from '../components/PgIcon.jsx'
import { useAuth } from '../context/auth.js'
import {
  fetchAssignments,
  fetchMySubmissions,
  getApiErrorMessage,
  getServerNowMs,
} from '../services/api.js'
import {
  getFeedbackStatusLabel,
  isAssignmentDeadlinePassed,
} from '../utils/workflow.js'

export default function StudentDashboard() {
  const { user } = useAuth()
  const [assignments, setAssignments] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [serverNowMs, setServerNowMs] = useState(() => getServerNowMs())

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      fetchAssignments({ signal: controller.signal }),
      fetchMySubmissions({ signal: controller.signal }),
    ])
      .then(([assignmentList, submissionList]) => {
        setAssignments(assignmentList)
        setSubmissions(submissionList)
        setServerNowMs(getServerNowMs())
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

  const gradedSubmissions = submissions.filter(
    (submission) => submission.marks !== null && submission.marks !== undefined,
  )
  const avgMarks = gradedSubmissions.length
    ? gradedSubmissions.reduce((sum, s) => sum + Number(s.marks || 0), 0) / gradedSubmissions.length
    : 0
  const flaggedCount = submissions.filter((submission) => submission.flagged).length
  const completedPct = assignments.length
    ? Math.round((submissions.length / assignments.length) * 100)
    : 0

  const chartItems = [...submissions]
    .sort((a, b) => new Date(a.createdAt || a.submittedAt || 0) - new Date(b.createdAt || b.submittedAt || 0))
    .slice(-7)
  const chartMax = Math.max(100, ...chartItems.map((s) => Number(s.maxSimilarity) || 0))
  const openAssignment = availableAssignments.find(
    (assignment) => !isAssignmentDeadlinePassed(assignment.dueDate, serverNowMs),
  )
  const firstSubmitTarget = openAssignment?._id
    ? `/submit/${openAssignment._id}`
    : '/assignments'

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
          <h1>Welcome back, {user.name}</h1>
          <p>
            Stay ahead of deadlines, review your similarity results and keep your academic work
            organised.
          </p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Link className="btn btn-outline-secondary btn-sm" to="/assignments">
            View assignments
          </Link>
          <Link className="btn btn-primary" to={firstSubmitTarget}>
            <PgIcon name="upload" size={15} />
            Submit work
          </Link>
        </div>
      </div>

      <section className="pg-dashboard-hero" aria-label="Workspace summary">
        <div className="pg-hero-copy">
          <span className="pg-eyebrow">Student workspace</span>
          <h2>Your academic work, clearly organised.</h2>
          <p>
            Track submissions, see your similarity status and keep every assignment moving toward
            completion.
          </p>
          <div className="pg-hero-pills">
            <span>Assignment-scoped checks</span>
            <span>Transparent scoring</span>
            <span>Instructor feedback</span>
          </div>
        </div>
        <div
          className="pg-orb"
          style={{ '--progress': `${loading ? 0 : completedPct * 3.6}deg` }}
        >
          <div>
            <strong>{loading ? '—' : `${completedPct}%`}</strong>
            <span>completed</span>
          </div>
        </div>
      </section>

      <section className="pg-stat-grid" aria-label="Your work at a glance">
        <div className="pg-stat-card pg-stat-card--blue">
          <div className="pg-stat-icon">
            <PgIcon name="assignments" size={18} />
          </div>
          <span>Assignments</span>
          <strong>{loading ? '—' : assignments.length}</strong>
          <div className="pg-stat-foot">Available in your workspace</div>
        </div>

        <div className="pg-stat-card pg-stat-card--purple">
          <div className="pg-stat-icon">
            <PgIcon name="upload" size={18} />
          </div>
          <span>Submitted</span>
          <strong>
            {loading ? (
              '—'
            ) : (
              <>
                {submissions.length}
                <small> / {assignments.length}</small>
              </>
            )}
          </strong>
          <div className="pg-stat-foot">
            {loading ? 'Loading...' : `${availableAssignments.length} still to submit`}
          </div>
        </div>

        <div className="pg-stat-card pg-stat-card--green">
          <div className="pg-stat-icon">
            <PgIcon name="results" size={18} />
          </div>
          <span>Average Marks</span>
          <strong>{loading ? '—' : avgMarks.toFixed(1)}</strong>
          <div className="pg-stat-foot">Across marked submissions</div>
        </div>

        <div className="pg-stat-card pg-stat-card--red">
          <div className="pg-stat-icon">
            <PgIcon name="shield" size={18} />
          </div>
          <span>Similarity Flags</span>
          <strong>{loading ? '—' : flaggedCount}</strong>
          <div className="pg-stat-foot">Visible only on your own work</div>
        </div>
      </section>

      {loading && <Loading label="Loading your dashboard..." />}
      {error && <ErrorMessage error={error} onRetry={retry} />}

      {!loading && !error && (
        <>
          <div className="pg-analytics-grid">
            <section className="pg-section-card">
              <div className="pg-section-heading">
                <div>
                  <span className="pg-eyebrow">Your activity</span>
                  <h2>Similarity trend</h2>
                  <p>Your latest submission similarity scores.</p>
                </div>
                <span className="pg-chart-chip">{submissions.length} submissions</span>
              </div>

              {chartItems.length > 0 ? (
                <div className="pg-bar-chart" aria-label="Similarity trend chart">
                  {chartItems.map((submission, index) => {
                    const value = Number(submission.maxSimilarity) || 0
                    const height = Math.max(8, Math.round((value / chartMax) * 100))
                    return (
                      <div className="pg-bar-item" key={submission._id || index}>
                        <div className="pg-bar-value">{value.toFixed(0)}%</div>
                        <div className="pg-bar-track">
                          <span
                            className={submission.flagged ? 'pg-bar-danger' : ''}
                            style={{ height: `${height}%` }}
                          />
                        </div>
                        <small>{index + 1}</small>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="pg-empty-state">
                  Submit your first assignment to see your similarity trend here.
                </div>
              )}
            </section>

            <aside className="pg-section-card pg-progress-panel">
              <div>
                <span className="pg-eyebrow">Completion</span>
                <h2>Submission progress</h2>
                <p>Keep your coursework moving.</p>
              </div>
              <div
                className="pg-orb my-3"
                style={{ '--progress': `${completedPct * 3.6}deg` }}
              >
                <div>
                  <strong>{completedPct}%</strong>
                  <span>done</span>
                </div>
              </div>
              <div className="pg-progress-caption">
                <span>{submissions.length} submitted</span>
                <span>{availableAssignments.length} pending</span>
              </div>
            </aside>
          </div>

          <section className="pg-section pg-section-card">
            <div className="pg-section-heading">
              <div>
                <span className="pg-eyebrow">Up next</span>
                <h2>Available assignments</h2>
                <p>Choose an assignment to read the instructions and submit your work.</p>
              </div>
              <Link className="btn btn-outline-secondary btn-sm" to="/assignments">
                Open all
              </Link>
            </div>

            {availableAssignments.length === 0 ? (
              <div className="pg-empty-state">
                <strong>All caught up</strong>
                You have no pending assignments right now.
              </div>
            ) : (
              <div className="pg-cards-grid">
                {availableAssignments.slice(0, 3).map((assignment) => {
                  const pastDue = isAssignmentDeadlinePassed(assignment.dueDate, serverNowMs)
                  return (
                    <AssignmentCard
                      key={assignment._id}
                      actionLabel={pastDue ? 'Deadline passed' : 'Submit assignment'}
                      actionTo={`/submit/${assignment._id}`}
                      assignment={assignment}
                      nowMs={serverNowMs}
                    />
                  )
                })}
              </div>
            )}
          </section>

          <section className="pg-section pg-section-card">
            <div className="pg-section-heading">
              <div>
                <span className="pg-eyebrow">Recent</span>
                <h2>Recent submissions</h2>
                <p>Submission status returned by PlagiGuard.</p>
              </div>
            </div>

            {submissions.length === 0 ? (
              <div className="pg-empty-state">
                <strong>No results yet</strong>
                Your submitted assignments will appear here.
              </div>
            ) : (
              <div className="pg-submission-list">
                {submissions.slice(0, 5).map((submission) => {
                  const feedbackStatus = getFeedbackStatusLabel(submission)
                  const hasFeedback = feedbackStatus === 'Feedback Provided'
                  const writtenFeedback =
                    submission.feedbackDetails?.writtenFeedback || submission.feedback || ''
                  const suggestions =
                    submission.feedbackDetails?.improvementSuggestions || ''
                  const gradeText =
                    submission.feedbackDetails?.grade || submission.grade || ''

                  return (
                    <article className="pg-submission-row" key={submission._id}>
                      <div className="pg-submission-row-main">
                        <div
                          className={`pg-activity-dot${submission.flagged ? ' is-flagged' : ''}`}
                        />
                        <div>
                          <strong>{submission.assignment?.title || 'Assignment'}</strong>
                          <span>
                            {submission.assignment?.course || 'Course not provided'}
                            {submission.marks !== null && submission.marks !== undefined
                              ? ` · Marks: ${submission.marks}/${submission.assignment?.maxMarks ?? 100}`
                              : ' · Ungraded'}
                            {gradeText ? ` · Grade: ${gradeText}` : ''}
                          </span>
                          {writtenFeedback && (
                            <span>Feedback: {writtenFeedback}</span>
                          )}
                          {suggestions && (
                            <span>Suggestions: {suggestions}</span>
                          )}
                        </div>
                      </div>
                      <div className="pg-submission-status">
                        <span
                          className={`pg-badge ${
                            hasFeedback ? 'pg-badge--success' : 'pg-badge--warning'
                          }`}
                        >
                          {feedbackStatus}
                        </span>
                        <span
                          className={`pg-badge ${
                            submission.flagged ? 'pg-badge--danger' : 'pg-badge--success'
                          }`}
                        >
                          {submission.status || (submission.flagged ? 'Flagged' : 'Submitted')}
                        </span>
                        <span>{Number(submission.maxSimilarity ?? 0).toFixed(1)}% similarity</span>
                        <span>{submission.wordCount ?? 0} words</span>
                        <Link
                          className="btn btn-sm btn-outline-primary"
                          to={`/submissions/${submission._id}`}
                        >
                          {hasFeedback ? 'View feedback' : 'View'}
                        </Link>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          <section className="pg-section pg-section-card">
            <div className="pg-section-heading">
              <div>
                <span className="pg-eyebrow">Quick actions</span>
                <h2>Keep your workspace moving</h2>
                <p>Common actions are one click away.</p>
              </div>
            </div>
            <div className="pg-quick-actions-grid">
              <Link className="pg-quick-action" to={firstSubmitTarget}>
                <span>
                  <PgIcon name="upload" size={16} />
                </span>
                <div>
                  <strong>Submit assignment</strong>
                  <small>Paste text or upload your file.</small>
                </div>
                <b>→</b>
              </Link>
              <Link className="pg-quick-action" to="/assignments">
                <span>
                  <PgIcon name="assignments" size={16} />
                </span>
                <div>
                  <strong>Check deadlines</strong>
                  <small>See what is due next.</small>
                </div>
                <b>→</b>
              </Link>
              <Link className="pg-quick-action" to="/profile">
                <span>
                  <PgIcon name="user" size={16} />
                </span>
                <div>
                  <strong>Update profile</strong>
                  <small>Keep your account details current.</small>
                </div>
                <b>→</b>
              </Link>
            </div>
          </section>
        </>
      )}
    </main>
  )
}
