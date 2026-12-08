import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AssignmentCard from '../components/AssignmentCard.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import { useAuth } from '../context/auth.js'
import { fetchAssignments, fetchMySubmissions, getApiErrorMessage } from '../services/api.js'

export default function Assignments() {
  const { user } = useAuth()
  const [assignments, setAssignments] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    const requests = [fetchAssignments({ signal: controller.signal })]
    if (user.role === 'student') requests.push(fetchMySubmissions({ signal: controller.signal }))

    Promise.all(requests)
      .then(([assignmentList, submissionList = []]) => {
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
  }, [reloadKey, user.role])

  const submissionsByAssignment = new Map(
    submissions.map((submission) => [submission.assignment?._id, submission]),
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
          <p className="pg-eyebrow">{user.role} workspace</p>
          <h1>Assignments</h1>
          <p>
            {user.role === 'student'
              ? 'Browse assignments, submit your work, and review grades and similarity.'
              : 'Assignments created for your courses and their similarity reports.'}
          </p>
        </div>
      </div>

      {loading && <Loading label="Loading assignments..." />}
      {error && <ErrorMessage error={error} onRetry={retry} />}
      {!loading && !error && assignments.length === 0 && (
        <div className="pg-empty-state">No assignments are available yet.</div>
      )}
      {!loading && !error && assignments.length > 0 && (
        <div className="row g-3">
          {assignments.map((assignment) => {
            const submission = submissionsByAssignment.get(assignment._id)
            const isInstructor = user.role === 'instructor'

            return (
              <div className="col-md-6 col-xl-4" key={assignment._id}>
                <AssignmentCard
                  actionLabel={
                    isInstructor
                      ? 'View similarity report'
                      : submission
                        ? 'View submission'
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
                    !isInstructor && submission ? (
                      <Link className="btn btn-outline-secondary" to={`/submit/${assignment._id}`}>
                        Resubmit
                      </Link>
                    ) : null
                  }
                  status={submission ? submission.status || 'Submitted' : undefined}
                />
                {submission && !isInstructor && (
                  <p className="pg-assignment-note">
                    {submission.wordCount ?? 0} words · {Number(submission.maxSimilarity ?? 0).toFixed(1)}% similarity
                    {submission.marks !== null && submission.marks !== undefined
                      ? ` · Marks: ${submission.marks}/${assignment.maxMarks ?? 100}`
                      : ''}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}
    </main>
  )
}
