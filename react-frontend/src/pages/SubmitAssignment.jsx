import { useParams } from 'react-router-dom'

export default function SubmitAssignment() {
  const { id } = useParams()

  return (
    <main className="pg-page-placeholder">
      <h1>Submit assignment</h1>
      <p>Assignment ID: {id}</p>
      <p>Submission features will be added next.</p>
    </main>
  )
}
