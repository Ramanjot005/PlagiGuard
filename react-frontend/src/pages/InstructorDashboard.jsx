import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AssignmentCard from '../components/AssignmentCard.jsx'
import AssignmentForm from '../components/AssignmentForm.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import { useAuth } from '../context/auth.js'
import {
  createAssignment,
  deleteAssignment,
  fetchAssignments,
  getApiErrorMessage,
  updateAssignment,
} from '../services/api.js'

export default function InstructorDashboard() {
  const { user } = useAuth()
  const [assignments, setAssignments] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editingAssignment, setEditingAssignment] = useState(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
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

  async function handleUpdate(updates) {
    if (!editingAssignment) return false
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const updated = await updateAssignment(editingAssignment._id, updates)
      setAssignments((current) =>
        current.map((item) => (item._id === updated._id ? updated : item)),
      )
      setEditingAssignment(null)
      setSuccess('Assignment updated successfully.')
      return true
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
      return false
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id) {
    setDeletingId(id)
    setError('')
    setSuccess('')

    try {
      await deleteAssignment(id)
      setAssignments((current) => current.filter((item) => item._id !== id))
      setConfirmDeleteId(null)
      if (editingAssignment?._id === id) setEditingAssignment(null)
      setSuccess('Assignment deleted successfully.')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
      setConfirmDeleteId(null)
    } finally {
      setDeletingId(null)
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
          <p>Create assignments, configure similarity thresholds, and review reports.</p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Link className="btn btn-outline-secondary" to="/settings">Similarity settings</Link>
          <Link className="btn btn-outline-primary" to="/assignments">View assignments</Link>
        </div>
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
            <h2>{editingAssignment ? `Edit: ${editingAssignment.title}` : 'Create an assignment'}</h2>
            <p>
              {editingAssignment
                ? 'Update coursework details or clear optional minimum word count.'
                : 'These fields match the assignment creation API.'}
            </p>
          </div>
        </div>
        {error && <ErrorMessage error={error} />}
        {success && <div className="alert alert-success" role="status">{success}</div>}
        <AssignmentForm
          key={editingAssignment?._id || 'create'}
          initialValues={editingAssignment}
          onCancel={editingAssignment ? () => setEditingAssignment(null) : undefined}
          onSubmit={editingAssignment ? handleUpdate : handleCreate}
          submitLabel={editingAssignment ? 'Save changes' : 'Create assignment'}
          submitting={saving}
          submittingLabel={editingAssignment ? 'Saving changes...' : 'Creating assignment...'}
        />
      </section>

      <section className="pg-section">
        <div className="pg-section-heading">
          <div>
            <h2>Your assignments</h2>
            <p>Select an assignment to inspect its similarity report, edit details, or delete.</p>
          </div>
        </div>
        {loading && <Loading label="Loading your assignments..." />}
        {error && !assignments.length && (
          <ErrorMessage
            error={error}
            onRetry={retry}
          />
        )}
        {!loading && !error && assignments.length === 0 && (
          <div className="pg-empty-state">You have not created any assignments yet.</div>
        )}
        {!loading && assignments.length > 0 && (
          <div className="row g-3">
            {assignments.map((assignment) => {
              const isConfirming = confirmDeleteId === assignment._id
              const isDeleting = deletingId === assignment._id

              return (
                <div className="col-md-6 col-xl-4" key={assignment._id}>
                  <AssignmentCard
                    actionLabel="View report"
                    actionTo={`/report/${assignment._id}`}
                    assignment={assignment}
                    footer={
                      isConfirming ? (
                        <>
                          <button
                            className="btn btn-sm btn-danger"
                            disabled={isDeleting}
                            onClick={() => handleDelete(assignment._id)}
                            type="button"
                          >
                            {isDeleting ? 'Deleting...' : 'Confirm delete'}
                          </button>
                          <button
                            className="btn btn-sm btn-outline-secondary"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                            type="button"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            className="btn btn-outline-secondary"
                            onClick={() => {
                              setError('')
                              setSuccess('')
                              setEditingAssignment(assignment)
                              window.scrollTo({ top: 0, behavior: 'smooth' })
                            }}
                            type="button"
                          >
                            Edit
                          </button>
                          <button
                            className="btn btn-outline-danger"
                            onClick={() => {
                              setError('')
                              setSuccess('')
                              setConfirmDeleteId(assignment._id)
                            }}
                            type="button"
                          >
                            Delete
                          </button>
                        </>
                      )
                    }
                  />
                </div>
              )
            })}
          </div>
        )}
      </section>
    </main>
  )
}
