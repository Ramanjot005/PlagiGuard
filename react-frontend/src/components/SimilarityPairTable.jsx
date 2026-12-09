import { Link } from 'react-router-dom'

function displayName(person) {
  if (person && typeof person === 'object') return person.name || person.email || 'Unknown student'
  return person || 'Unknown student'
}

function displayId(value) {
  if (value && typeof value === 'object') return value._id || value.id || '—'
  return value || '—'
}

export default function SimilarityPairTable({
  pairs = [],
  emptyMessage = 'No similar submission pairs found.',
}) {
  if (!pairs.length) {
    return <div className="pg-empty-state">{emptyMessage}</div>
  }

  return (
    <div className="table-responsive pg-table-wrap">
      <table className="table align-middle mb-0">
        <thead>
          <tr>
            <th scope="col">Student 1</th>
            <th scope="col">Submission 1</th>
            <th scope="col">Student 2</th>
            <th scope="col">Submission 2</th>
            <th scope="col">Similarity</th>
            <th scope="col">Backend status</th>
          </tr>
        </thead>
        <tbody>
          {pairs.map((pair, index) => {
            const sub1Id = displayId(pair.submission1)
            const sub2Id = displayId(pair.submission2)
            const sim = Number(pair.similarity || 0)
            const toneClass = pair.flagged ? 'is-danger' : sim >= 15 ? 'is-watch' : ''

            return (
              <tr key={`${sub1Id}-${sub2Id}-${index}`}>
                <td>
                  <strong>{displayName(pair.student1)}</strong>
                </td>
                <td>
                  {sub1Id !== '—' ? (
                    <Link to={`/submissions/${sub1Id}`}>
                      <code>{sub1Id}</code>
                    </Link>
                  ) : (
                    <code>—</code>
                  )}
                </td>
                <td>
                  <strong>{displayName(pair.student2)}</strong>
                </td>
                <td>
                  {sub2Id !== '—' ? (
                    <Link to={`/submissions/${sub2Id}`}>
                      <code>{sub2Id}</code>
                    </Link>
                  ) : (
                    <code>—</code>
                  )}
                </td>
                <td>
                  <strong>{sim.toFixed(1)}%</strong>
                  <div className="pg-score-meter">
                    <span className={toneClass} style={{ width: `${Math.min(100, sim)}%` }} />
                  </div>
                </td>
                <td>
                  <span
                    className={`pg-badge ${
                      pair.flagged ? 'pg-badge--danger' : 'pg-badge--neutral'
                    }`}
                  >
                    {pair.flagged ? 'Flagged' : 'Not flagged'}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
