import { useState } from 'react'

const EMPTY_VALUES = {
  title: '',
  course: '',
  description: '',
  dueDate: '',
  maxMarks: '100',
  minWords: '',
}

function toDateTimeLocalValue(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (part) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

function toFormValues(initialValues) {
  if (!initialValues) return EMPTY_VALUES
  return {
    title: initialValues.title || '',
    course: initialValues.course || '',
    description: initialValues.description || '',
    dueDate: toDateTimeLocalValue(initialValues.dueDate),
    maxMarks:
      initialValues.maxMarks !== undefined && initialValues.maxMarks !== null
        ? String(initialValues.maxMarks)
        : '100',
    minWords:
      initialValues.minWords !== undefined && initialValues.minWords !== null
        ? String(initialValues.minWords)
        : '',
  }
}

export default function AssignmentForm({
  initialValues = null,
  onSubmit,
  onCancel,
  submitting = false,
  submitLabel = 'Create assignment',
  submittingLabel = 'Creating assignment...',
}) {
  const [values, setValues] = useState(() => toFormValues(initialValues))

  function updateField(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    let normalizedDueDate = null
    if (values.dueDate) {
      const parsedDueDate = new Date(values.dueDate)
      normalizedDueDate = Number.isNaN(parsedDueDate.getTime())
        ? values.dueDate
        : parsedDueDate.toISOString()
    }

    const assignment = {
      title: values.title.trim(),
      course: values.course.trim(),
      description: values.description.trim(),
      dueDate: normalizedDueDate,
      maxMarks: Number(values.maxMarks),
      minWords: values.minWords ? Number(values.minWords) : null,
    }

    const ok = await onSubmit(assignment)
    if (ok && !initialValues) setValues(EMPTY_VALUES)
  }

  return (
    <form className="pg-form-card" onSubmit={handleSubmit}>
      <div className="row g-3">
        <div className="col-md-6">
          <label className="form-label" htmlFor="assignment-title">Title</label>
          <input
            className="form-control"
            id="assignment-title"
            maxLength={160}
            name="title"
            onChange={updateField}
            required
            value={values.title}
          />
        </div>
        <div className="col-md-6">
          <label className="form-label" htmlFor="assignment-course">Course</label>
          <input
            className="form-control"
            id="assignment-course"
            maxLength={120}
            name="course"
            onChange={updateField}
            required
            value={values.course}
          />
        </div>
        <div className="col-12">
          <label className="form-label" htmlFor="assignment-description">Description</label>
          <textarea
            className="form-control"
            id="assignment-description"
            name="description"
            onChange={updateField}
            rows={3}
            value={values.description}
          />
        </div>
        <div className="col-md-4">
          <label className="form-label" htmlFor="assignment-deadline">Deadline</label>
          <input
            className="form-control"
            id="assignment-deadline"
            name="dueDate"
            onChange={updateField}
            type="datetime-local"
            value={values.dueDate}
          />
        </div>
        <div className="col-md-4">
          <label className="form-label" htmlFor="assignment-max-marks">Maximum marks</label>
          <input
            className="form-control"
            id="assignment-max-marks"
            min="1"
            name="maxMarks"
            onChange={updateField}
            required
            type="number"
            value={values.maxMarks}
          />
        </div>
        <div className="col-md-4">
          <label className="form-label" htmlFor="assignment-min-words">Minimum words (optional)</label>
          <input
            className="form-control"
            id="assignment-min-words"
            min="5"
            max="5000"
            name="minWords"
            onChange={updateField}
            type="number"
            value={values.minWords}
          />
        </div>
      </div>
      <div className="d-flex gap-2 flex-wrap mt-4">
        <button className="btn btn-primary" disabled={submitting} type="submit">
          {submitting ? submittingLabel : submitLabel}
        </button>
        {onCancel && (
          <button
            className="btn btn-outline-secondary"
            disabled={submitting}
            onClick={onCancel}
            type="button"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
