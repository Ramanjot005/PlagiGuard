import { useParams } from 'react-router-dom'

export default function SimilarityReport() {
  const { id } = useParams()

  return (
    <main className="pg-page-placeholder">
      <h1>Similarity report</h1>
      <p>Submission ID: {id}</p>
      <p>Report features will be added next.</p>
    </main>
  )
}
