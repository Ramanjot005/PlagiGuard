import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import AssignmentCard from '../components/AssignmentCard.jsx'
import AssignmentForm from '../components/AssignmentForm.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import PgIcon from '../components/PgIcon.jsx'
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
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editingAssignment, setEditingAssignment] = useState(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [nowMs] = useState(() => Date.now())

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

  const activeDeadlinesCount = useMemo(
    () =>
      assignments.filter((a) => {
        if (!a.dueDate) return true
        const time = new Date(a.dueDate).getTime()
        return Number.isNaN(time) || time >= nowMs
      }).length,
    [assignments, nowMs],
  )

  const customMinWordsCount = useMemo(
    () => assignments.filter((a) => a.minWords != null).length,
    [assignments],
  )

  const filteredAssignments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return assignments
    return assignments.filter((a) =>
      `${a.title || ''} ${a.course || ''} ${a.description || ''}`.toLowerCase().includes(query),
    )
  }, [assignments, searchQuery])

  return (
    <main className="pg-page">
      <div className="pg-page-heading">
        <div>
          <p className="pg-eyebrow">Instructor workspace</p>
          <h1>Instructor Dashboard</h1>
          <p>
            Welcome, {user.name}. Create assignments, configure similarity thresholds, and review
            reports from one workspace.
          </p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Link className="btn btn-outline-secondary btn-sm" to="/settings">
            <PgIcon name="settings" size={15} />
            Similarity settings
          </Link>
          <Link className="btn btn-primary btn-sm" to="/assignments">
            <PgIcon name="assignments" size={15} />
            View assignments
          </Link>
        </div>
      </div>

      <section className="pg-dashboard-hero" aria-label="Instructor summary">
        <div className="pg-hero-copy">
          <span className="pg-eyebrow">Instructor workspace</span>
          <h2>A clearer view of your coursework.</h2>
          <p>
            Publish assignments, inspect pairwise similarity reports, and manage grading from one
            unified dashboard.
          </p>
          <div className="pg-hero-pills">
            <span>Pairwise comparison</span>
            <span>Marking workflow</span>
            <span>Assignment management</span>
          </div>
        </div>
        <div className="pg-orb pg-orb--navy" style={{ '--progress': '360deg' }}>
          <div>
            <strong>{loading ? '—' : assignments.length}</strong>
            <span>published</span>
          </div>
        </div>
      </section>

      <section className="pg-stat-grid" aria-label="Instructor overview">
        <div className="pg-stat-card pg-stat-card--blue">
          <div className="pg-stat-icon">
            <PgIcon name="assignments" size={18} />
          </div>
          <span>Your assignments</span>
          <strong>{loading ? '—' : assignments.length}</strong>
          <div className="pg-stat-foot">Published coursework</div>
        </div>

        <div className="pg-stat-card pg-stat-card--purple">
          <div className="pg-stat-icon">
            <PgIcon name="reports" size={18} />
          </div>
          <span>Reports available</span>
          <strong>{loading ? '—' : assignments.length}</strong>
          <div className="pg-stat-foot">Assignment-scoped analysis</div>
        </div>

        <div className="pg-stat-card pg-stat-card--green">
          <div className="pg-stat-icon">
            <PgIcon name="results" size={18} />
          </div>
          <span>Active deadlines</span>
          <strong>{loading ? '—' : activeDeadlinesCount}</strong>
          <div className="pg-stat-foot">Open or upcoming due dates</div>
        </div>

        <div className="pg-stat-card pg-stat-card--red">
          <div className="pg-stat-icon">
            <PgIcon name="shield" size={18} />
          </div>
          <span>Custom word rules</span>
          <strong>{loading ? '—' : customMinWordsCount}</strong>
          <div className="pg-stat-foot">Assignments with min-words set</div>
        </div>
      </section>

      <section className="pg-section pg-section-card">
        <div className="pg-section-heading">
          <div>
            <span className="pg-eyebrow">Coursework builder</span>
            <h2>
              {editingAssignment ? `Edit: ${editingAssignment.title}` : 'Create an assignment'}
            </h2>
            <p>
              {editingAssignment
                ? 'Update coursework details or clear optional minimum word count.'
                : 'New assignments appear immediately in student accounts.'}
            </p>
          </div>
          <span className="pg-badge pg-badge--success">Instructor only</span>
        </div>

        {error && <ErrorMessage error={error} />}
        {success && (
          <div className="alert alert-success" role="status">
            {success}
          </div>
        )}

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

      <section className="pg-section pg-section-card">
        <div className="pg-section-heading">
          <div>
            <span className="pg-eyebrow">Published work</span>
            <h2>Your assignments</h2>
            <p>Select an assignment to inspect its similarity report, edit details, or delete.</p>
          </div>
          {!loading && assignments.length > 0 && (
            <input
              aria-label="Search assignments"
              className="pg-search-input"
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search assignments..."
              type="search"
              value={searchQuery}
            />
          )}
        </div>

        {loading && <Loading label="Loading your assignments..." />}
        {error && !assignments.length && <ErrorMessage error={error} onRetry={retry} />}
        {!loading && !error && assignments.length === 0 && (
          <div className="pg-empty-state">
            <strong>No assignments yet</strong>
            You have not created any assignments yet.
          </div>
        )}
        {!loading && assignments.length > 0 && filteredAssignments.length === 0 && (
          <div className="pg-empty-state">
            <strong>No matching assignments</strong>
            Try a different search term.
          </div>
        )}
        {!loading && filteredAssignments.length > 0 && (
          <div className="pg-cards-grid">
            {filteredAssignments.map((assignment) => {
              const isConfirming = confirmDeleteId === assignment._id
              const isDeleting = deletingId === assignment._id

              return (
                <AssignmentCard
                  key={assignment._id}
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
                          className="btn btn-sm btn-outline-secondary"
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
                          className="btn btn-sm btn-outline-danger"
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
              )
            })}
          </div>
        )}
      </section>
    </main>
  )
}
