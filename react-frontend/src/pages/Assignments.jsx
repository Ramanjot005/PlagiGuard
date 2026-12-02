import { useEffect, useState } from 'react'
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
              ? 'Browse assignments and continue your submissions.'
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
                  actionLabel={isInstructor ? 'View similarity report' : 'Submit assignment'}
                  actionTo={
                    isInstructor
                      ? `/report/${assignment._id}`
                      : submission
                        ? undefined
                        : `/submit/${assignment._id}`
                  }
                  assignment={assignment}
                  status={submission ? 'Submitted' : undefined}
                />
                {submission && !isInstructor && (
                  <p className="pg-assignment-note">
                    Latest submission: {submission.status || 'Submitted'} · {submission.wordCount ?? 0} words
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
