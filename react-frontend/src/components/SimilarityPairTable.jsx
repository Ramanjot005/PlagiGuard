function displayName(person) {
  if (person && typeof person === 'object') return person.name || person.email || 'Unknown student'
  return person || 'Unknown student'
}

function displayId(value) {
  if (value && typeof value === 'object') return value._id || value.id || '—'
  return value || '—'
}

export default function SimilarityPairTable({ pairs = [], emptyMessage = 'No similar submission pairs found.' }) {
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
          {pairs.map((pair, index) => (
            <tr key={`${displayId(pair.submission1)}-${displayId(pair.submission2)}-${index}`}>
              <td>{displayName(pair.student1)}</td>
              <td><code>{displayId(pair.submission1)}</code></td>
              <td>{displayName(pair.student2)}</td>
              <td><code>{displayId(pair.submission2)}</code></td>
              <td><strong>{Number(pair.similarity).toFixed(1)}%</strong></td>
              <td>
                <span className={`badge ${pair.flagged ? 'text-bg-danger' : 'text-bg-secondary'}`}>
                  {pair.flagged ? 'Flagged' : 'Not flagged'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
