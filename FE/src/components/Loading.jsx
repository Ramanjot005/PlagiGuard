export default function Loading({ label = 'Loading...', className = '' }) {
  return (
    <div
      className={`pg-loading ${className}`.trim()}
      role="status"
      aria-live="polite"
    >
      <span className="spinner-border spinner-border-sm" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}
