export default function ThresholdSlider({ value, onChange, pairCount }) {
  return (
    <section className="pg-threshold" aria-label="Similarity threshold filter">
      <div className="d-flex align-items-center justify-content-between gap-3">
        <label className="form-label mb-0" htmlFor="similarity-threshold">
          Minimum similarity
        </label>
        <strong className="pg-threshold-value">{value}%</strong>
      </div>
      <input
        className="form-range mt-2"
        id="similarity-threshold"
        max="100"
        min="0"
        onChange={(event) => onChange(Number(event.target.value))}
        type="range"
        value={value}
      />
      <div className="pg-threshold-scale">
        <span>0%</span>
        <span>100%</span>
      </div>
      <p className="form-text mb-0 mt-2">
        Showing {pairCount} matching {pairCount === 1 ? 'pair' : 'pairs'}. This filter does not change the backend flagged status.
      </p>
    </section>
  )
}
