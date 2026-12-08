import { useRef, useState } from 'react'
import { countWords } from '../utils/workflow.js'

const MAX_FILE_SIZE = 10 * 1024 * 1024
const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt']

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export default function SubmissionForm({
  minimumWords,
  onSubmit,
  onFileSubmit,
  submitting = false,
}) {
  const [mode, setMode] = useState('text')
  const [text, setText] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const fileInputRef = useRef(null)
  const wordCount = countWords(text)

  function handleFileChange(event) {
    setFileError('')
    const file = event.target.files?.[0] || null
    if (!file) {
      setSelectedFile(null)
      return
    }

    const lowerName = file.name.toLowerCase()
    const validExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
    if (!validExt) {
      setSelectedFile(null)
      setFileError('Only PDF, DOCX, and TXT files are supported.')
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      setSelectedFile(null)
      setFileError('File size cannot exceed 10 MB.')
      return
    }

    setSelectedFile(file)
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (mode === 'file') {
      if (!selectedFile || fileError || !onFileSubmit) return
      const submitted = await onFileSubmit(selectedFile)
      if (submitted) {
        setSelectedFile(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
      return
    }

    const submitted = await onSubmit(text)
    if (submitted) setText('')
  }

  const isTextInvalid =
    mode === 'text' &&
    (wordCount === 0 || (minimumWords != null && wordCount < minimumWords))
  const isFileInvalid = mode === 'file' && (!selectedFile || Boolean(fileError))

  return (
    <form className="pg-form-card" onSubmit={handleSubmit}>
      <div className="btn-group mb-3" role="group" aria-label="Submission input method">
        <button
          className={`btn btn-sm ${mode === 'text' ? 'btn-primary' : 'btn-outline-primary'}`}
          onClick={() => setMode('text')}
          type="button"
        >
          Type or paste text
        </button>
        <button
          className={`btn btn-sm ${mode === 'file' ? 'btn-primary' : 'btn-outline-primary'}`}
          onClick={() => setMode('file')}
          type="button"
        >
          Upload PDF / DOCX / TXT
        </button>
      </div>

      {mode === 'text' ? (
        <>
          <label className="form-label" htmlFor="submission-text">
            Your assignment text
          </label>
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
          {minimumWords != null && wordCount > 0 && wordCount < minimumWords && (
            <p className="pg-validation-note mt-2" role="status">
              Add {minimumWords - wordCount} more {minimumWords - wordCount === 1 ? 'word' : 'words'} to submit.
            </p>
          )}
        </>
      ) : (
        <>
          <label className="form-label" htmlFor="submission-file">
            Upload document (.pdf, .docx, .txt — max 10 MB)
          </label>
          <input
            accept=".pdf,.docx,.txt"
            className="form-control"
            id="submission-file"
            onChange={handleFileChange}
            ref={fileInputRef}
            type="file"
          />
          <div className="d-flex flex-wrap justify-content-between gap-2 mt-2">
            <span className="form-text">
              {selectedFile
                ? `Selected: ${selectedFile.name} (${formatBytes(selectedFile.size)})`
                : 'Text will be extracted and validated on the server.'}
            </span>
            {minimumWords != null && (
              <span className="form-text">Minimum required: {minimumWords} words</span>
            )}
          </div>
          {fileError && (
            <p className="text-danger small mt-2 mb-0" role="alert">
              {fileError}
            </p>
          )}
        </>
      )}

      <button
        className="btn btn-primary mt-4"
        disabled={submitting || isTextInvalid || isFileInvalid}
        type="submit"
      >
        {submitting ? 'Submitting...' : mode === 'file' ? 'Upload & submit file' : 'Submit assignment'}
      </button>
    </form>
  )
}
