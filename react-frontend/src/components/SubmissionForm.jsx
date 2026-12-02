import { useState } from 'react'
import { countWords } from '../utils/workflow.js'

export default function SubmissionForm({
  minimumWords,
  onSubmit,
  submitting = false,
}) {
  const [text, setText] = useState('')
  const wordCount = countWords(text)

  async function handleSubmit(event) {
    event.preventDefault()
    const submitted = await onSubmit(text)
    if (submitted) setText('')
  }

  return (
    <form className="pg-form-card" onSubmit={handleSubmit}>
      <label className="form-label" htmlFor="submission-text">Your assignment text</label>
      <textarea
        className="form-control pg-submission-textarea"
        id="submission-text"
        onChange={(event) => setText(event.target.value)}
        placeholder="Write or paste your assignment here..."
        required
        value={text}
      />
      <div className="d-flex flex-wrap justify-content-between gap-2 mt-2">
        <span className="form-text" aria-live="polite">
          {wordCount} {wordCount === 1 ? 'word' : 'words'}
        </span>
        {minimumWords != null && (
          <span className="form-text">Minimum required: {minimumWords} words</span>
        )}
      </div>
      <button
        className="btn btn-primary mt-4"
        disabled={submitting || wordCount === 0 || (minimumWords != null && wordCount < minimumWords)}
        type="submit"
      >
        {submitting ? 'Submitting...' : 'Submit assignment'}
      </button>
      {minimumWords != null && wordCount > 0 && wordCount < minimumWords && (
        <p className="pg-validation-note mt-2" role="status">
          Add {minimumWords - wordCount} more {minimumWords - wordCount === 1 ? 'word' : 'words'} to submit.
        </p>
      )}
    </form>
  )
}
