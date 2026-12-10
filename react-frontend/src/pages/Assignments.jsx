import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import AssignmentCard from '../components/AssignmentCard.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import { useAuth } from '../context/auth.js'
import {
  fetchAssignments,
  fetchMySubmissions,
  getApiErrorMessage,
  getServerNowMs,
} from '../services/api.js'
import { isAssignmentDeadlinePassed } from '../utils/workflow.js'

export default function Assignments() {
  const { user } = useAuth()
  const [assignments, setAssignments] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [nowMs, setNowMs] = useState(() => getServerNowMs())

  useEffect(() => {
    const controller = new AbortController()

    const requests = [fetchAssignments({ signal: controller.signal })]
    if (user.role === 'student') requests.push(fetchMySubmissions({ signal: controller.signal }))

    Promise.all(requests)
      .then(([assignmentList, submissionList = []]) => {
        setAssignments(assignmentList)
        setSubmissions(submissionList)
        setNowMs(getServerNowMs())
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(getApiErrorMessage(requestError))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [reloadKey, user.role])

  const submissionsByAssignment = useMemo(
    () => new Map(submissions.map((submission) => [submission.assignment?._id, submission])),
    [submissions],
  )

  const filteredAssignments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return assignments
    return assignments.filter((assignment) => {
      const submission = submissionsByAssignment.get(assignment._id)
      const haystack = `${assignment.title || ''} ${assignment.course || ''} ${assignment.description || ''} ${
        submission ? submission.status || 'submitted' : 'available'
      }`.toLowerCase()
      return haystack.includes(query)
    })
  }, [assignments, searchQuery, submissionsByAssignment])

  function retry() {
    setError('')
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  function isPastDue(dueDate) {
    return isAssignmentDeadlinePassed(dueDate, nowMs)
  }

  return (
    <main className="pg-page">
      <div className="pg-page-heading">
        <div>
          <p className="pg-eyebrow">{user.role} workspace</p>
          <h1>Assignments</h1>
          <p>
            {user.role === 'student'
              ? 'Browse assignments, submit your work, and review grades and similarity.'
              : 'Assignments created for your courses and their similarity reports.'}
          </p>
        </div>
        <span className="pg-chart-chip">
          {assignments.length} {assignments.length === 1 ? 'assignment' : 'assignments'}
        </span>
      </div>

      {!loading && !error && assignments.length > 0 && (
        <section className="pg-assignment-toolbar" aria-label="Search assignments">
          <div>
            <span className="pg-eyebrow">Coursework</span>
            <strong>Find an assignment quickly</strong>
            <small>Search by title, course, or status.</small>
          </div>
          <input
            aria-label="Search assignments"
            className="pg-search-input"
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search assignments..."
            type="search"
            value={searchQuery}
          />
        </section>
      )}

      {loading && <Loading label="Loading assignments..." />}
      {error && <ErrorMessage error={error} onRetry={retry} />}
      {!loading && !error && assignments.length === 0 && (
        <div className="pg-empty-state">
          <strong>No assignments published yet</strong>
          No assignments are available yet.
        </div>
      )}
      {!loading && !error && assignments.length > 0 && filteredAssignments.length === 0 && (
        <div className="pg-empty-state">
          <strong>No matching assignments</strong>
          Try clearing or changing your search query.
        </div>
      )}
      {!loading && !error && filteredAssignments.length > 0 && (
        <div className="pg-cards-grid">
          {filteredAssignments.map((assignment) => {
            const submission = submissionsByAssignment.get(assignment._id)
            const isInstructor = user.role === 'instructor'
            const pastDue = isPastDue(assignment.dueDate)

            return (
              <AssignmentCard
                key={assignment._id}
                actionLabel={
                  isInstructor
                    ? 'View similarity report'
                    : submission
                      ? 'View submission'
                      : pastDue
                        ? 'Deadline passed'
                        : 'Submit assignment'
                }
                actionTo={
                  isInstructor
                    ? `/report/${assignment._id}`
                    : submission
                      ? `/submissions/${submission._id}`
                      : `/submit/${assignment._id}`
                }
                assignment={assignment}
                footer={
                  !isInstructor && submission && !pastDue ? (
                    <Link
                      className="btn btn-sm btn-outline-secondary"
                      to={`/submit/${assignment._id}`}
                    >
                      Resubmit
                    </Link>
                  ) : null
                }
                nowMs={nowMs}
                status={submission ? submission.status || 'Submitted' : undefined}
                submission={!isInstructor ? submission : null}
              />
            )
          })}
        </div>
      )}
    </main>
  )
}
