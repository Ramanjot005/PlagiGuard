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

export default function AssignmentCard({
  assignment,
  actionTo,
  actionLabel = 'Open assignment',
  status,
}) {
  const displayedStatus = status || 'Available'

  return (
    <article className="card pg-assignment-card h-100">
      <div className="card-body d-flex flex-column">
        <div className="d-flex align-items-start justify-content-between gap-3">
          <div>
            <p className="pg-card-eyebrow">{assignment.course || 'Assignment'}</p>
            <h2 className="card-title pg-card-title">{assignment.title}</h2>
          </div>
          <span className="badge text-bg-primary">
            {displayedStatus}
          </span>
        </div>
        {assignment.description && (
          <p className="card-text pg-card-description">{assignment.description}</p>
        )}
        <dl className="pg-assignment-meta mt-auto">
          <div>
            <dt>Deadline</dt>
            <dd>{formatDate(assignment.dueDate)}</dd>
          </div>
          {assignment.minWords != null && (
            <div>
              <dt>Minimum words</dt>
              <dd>{assignment.minWords}</dd>
            </div>
          )}
        </dl>
        {actionTo && (
          <Link className="btn btn-primary mt-3 align-self-start" to={actionTo}>
            {actionLabel}
          </Link>
        )}
      </div>
    </article>
  )
}
