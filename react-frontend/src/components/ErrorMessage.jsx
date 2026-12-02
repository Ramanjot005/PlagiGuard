export default function ErrorMessage({ message }) {
  if (!message) return null

  return (
    <p className="pg-error-message" role="alert" aria-live="assertive">
      {message}
    </p>
  )
}
