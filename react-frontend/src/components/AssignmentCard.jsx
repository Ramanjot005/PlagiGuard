import { Link } from 'react-router-dom'

function formatDate(value) {
  if (!value) return 'No deadline'

  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'No deadline'
    : date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
}

function getDeadlineInfo(value) {
  if (!value) return { label: 'Open', state: 'normal' }
  const target = new Date(value)
  if (Number.isNaN(target.getTime())) return { label: 'Open', state: 'normal' }

  const diffDays = Math.ceil((target.getTime() - Date.now()) / 86400000)
  if (diffDays < 0) return { label: 'Past due', state: 'overdue' }
  if (diffDays === 0) return { label: 'Due today', state: 'urgent' }
  if (diffDays <= 2) return { label: `${diffDays}d left`, state: 'urgent' }
  if (diffDays <= 7) return { label: `${diffDays}d left`, state: 'soon' }
  return { label: `${diffDays}d left`, state: 'normal' }
}

function getStatusBadgeClass(displayedStatus, isFlagged) {
  if (isFlagged || String(displayedStatus).toLowerCase() === 'flagged') {
    return 'pg-badge pg-badge--danger'
  }
  const normalized = String(displayedStatus || '').toLowerCase()
  if (['submitted', 'graded', 'marked', 'approved'].includes(normalized)) {
    return 'pg-badge pg-badge--success'
  }
  if (normalized === 'available' || normalized === 'not submitted') {
    return 'pg-badge pg-badge--primary'
  }
  return 'pg-badge pg-badge--neutral'
}

export default function AssignmentCard({
  assignment,
  actionTo,
  actionLabel = 'Open assignment',
  status,
  submission = null,
  footer = null,
}) {
  const displayedStatus = status || 'Available'
  const deadline = getDeadlineInfo(assignment.dueDate)
  const maxMarks = assignment.maxMarks ?? 100
  const isFlagged = Boolean(submission?.flagged)

  return (
    <article className="pg-assignment-card h-100">
      <div className="card-body d-flex flex-column">
        <div className="pg-assignment-top">
          <span className="pg-card-eyebrow">{assignment.course || 'Assignment'}</span>
          <span className={getStatusBadgeClass(displayedStatus, isFlagged)}>
            {displayedStatus}
          </span>
        </div>

        <h2 className="pg-card-title">{assignment.title}</h2>

        {assignment.description && (
          <p className="pg-card-description">{assignment.description}</p>
        )}

        <dl className="pg-assignment-meta mt-auto">
          <div>
            <dt>Due</dt>
            <dd>{formatDate(assignment.dueDate)}</dd>
          </div>
          <div>
            <dt>Max marks</dt>
            <dd>{maxMarks}</dd>
          </div>
          {assignment.minWords != null && (
            <div>
              <dt>Min words</dt>
              <dd>{assignment.minWords}</dd>
            </div>
          )}
          <div>
            <span className={`pg-deadline-badge ${deadline.state}`}>{deadline.label}</span>
          </div>
        </dl>

        {submission && (
          <div className="pg-result-box">
            <div>
              <small>Similarity</small>
              <strong>{Number(submission.maxSimilarity ?? 0).toFixed(1)}%</strong>
            </div>
            <div>
              <small>Status</small>
              <strong>{submission.flagged ? 'Flagged' : 'Received'}</strong>
            </div>
            <div>
              <small>Marks</small>
              <strong>
                {submission.marks !== null && submission.marks !== undefined
                  ? `${submission.marks}/${maxMarks}`
                  : 'Pending'}
              </strong>
            </div>
          </div>
        )}

        {(actionTo || footer) && (
          <div className="d-flex align-items-center flex-wrap gap-2 mt-3">
            {actionTo && (
              <Link className="btn btn-primary btn-sm" to={actionTo}>
                {actionLabel}
              </Link>
            )}
            {footer}
          </div>
        )}
      </div>
    </article>
  )
}
