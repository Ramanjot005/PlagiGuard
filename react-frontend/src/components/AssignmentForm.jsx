import { useState } from 'react'

const INITIAL_VALUES = {
  title: '',
  course: '',
  description: '',
  dueDate: '',
  maxMarks: '100',
  minWords: '',
}

export default function AssignmentForm({ onSubmit, submitting = false }) {
  const [values, setValues] = useState(INITIAL_VALUES)

  function updateField(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const assignment = {
      title: values.title.trim(),
      course: values.course.trim(),
      description: values.description.trim(),
      dueDate: values.dueDate || null,
      maxMarks: Number(values.maxMarks),
    }

    if (values.minWords) assignment.minWords = Number(values.minWords)

    const created = await onSubmit(assignment)
    if (created) setValues(INITIAL_VALUES)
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
            type="date"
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
      <button className="btn btn-primary mt-4" disabled={submitting} type="submit">
        {submitting ? 'Creating assignment...' : 'Create assignment'}
      </button>
    </form>
  )
}
