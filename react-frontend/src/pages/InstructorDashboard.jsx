import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AssignmentCard from '../components/AssignmentCard.jsx'
import AssignmentForm from '../components/AssignmentForm.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import { useAuth } from '../context/auth.js'
import { createAssignment, fetchAssignments, getApiErrorMessage } from '../services/api.js'

export default function InstructorDashboard() {
  const { user } = useAuth()
  const [assignments, setAssignments] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    fetchAssignments({ signal: controller.signal })
      .then(setAssignments)
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(getApiErrorMessage(requestError))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [reloadKey])

  async function handleCreate(assignment) {
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const created = await createAssignment(assignment)
      setAssignments((current) => [created, ...current])
      setSuccess('Assignment created successfully.')
      return true
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
      return false
    } finally {
      setSaving(false)
    }
  }

  function retry() {
    setError('')
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  return (
    <main className="pg-page">
      <div className="pg-page-heading">
        <div>
          <p className="pg-eyebrow">Instructor workspace</p>
          <h1>Welcome, {user.name}</h1>
          <p>Create assignments and review backend-generated similarity reports.</p>
        </div>
        <Link className="btn btn-outline-primary" to="/assignments">View assignments</Link>
      </div>

      <section className="pg-stat-grid" aria-label="Instructor overview">
        <div className="pg-stat-card">
          <span>Your assignments</span>
          <strong>{loading ? '—' : assignments.length}</strong>
        </div>
        <div className="pg-stat-card">
          <span>Reports available</span>
          <strong>{loading ? '—' : assignments.length}</strong>
        </div>
      </section>

      <section className="pg-section">
        <div className="pg-section-heading">
          <div>
            <h2>Create an assignment</h2>
            <p>These fields match the assignment creation API.</p>
          </div>
        </div>
        {error && <ErrorMessage error={error} />}
        {success && <div className="alert alert-success" role="status">{success}</div>}
        <AssignmentForm onSubmit={handleCreate} submitting={saving} />
      </section>

      <section className="pg-section">
        <div className="pg-section-heading">
          <div>
            <h2>Your assignments</h2>
            <p>Select an assignment to inspect its similarity report.</p>
          </div>
        </div>
        {loading && <Loading label="Loading your assignments..." />}
        {error && (
          <ErrorMessage
            error={error}
            onRetry={retry}
          />
        )}
        {!loading && !error && assignments.length === 0 && (
          <div className="pg-empty-state">You have not created any assignments yet.</div>
        )}
        {!loading && !error && assignments.length > 0 && (
          <div className="row g-3">
            {assignments.map((assignment) => (
              <div className="col-md-6 col-xl-4" key={assignment._id}>
                <AssignmentCard
                  actionLabel="View similarity report"
                  actionTo={`/report/${assignment._id}`}
                  assignment={assignment}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
