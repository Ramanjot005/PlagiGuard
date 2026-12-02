export default function ErrorMessage({ error, message, onRetry, className = '' }) {
  const content = message || (typeof error === 'string' ? error : error?.message)
  if (!content) return null

  return (
    <div className={`alert alert-danger pg-error ${className}`.trim()} role="alert">
      <span>{content}</span>
      {onRetry && (
        <button className="btn btn-sm btn-outline-danger" onClick={onRetry} type="button">
          Try again
        </button>
      )}
    </div>
  )
}
