export const DEADLINE_PASSED_MESSAGE =
  'Submission deadline has passed. You can no longer submit this assignment.'

export function isAssignmentDeadlinePassed(dueDate, nowMs = Date.now()) {
  if (!dueDate) return false
  const deadlineMs = new Date(dueDate).getTime()
  if (Number.isNaN(deadlineMs)) return false
  return nowMs >= deadlineMs
}

export function countWords(text) {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

export function filterPairsByThreshold(pairs, threshold) {
  return pairs.filter(
    (pair) => Number.isFinite(pair.similarity) && pair.similarity >= threshold,
  )
}

export function getFeedbackStatusLabel(submission, feedbackDetails = null) {
  const details = feedbackDetails || submission?.feedbackDetails || null
  if (details?.status === 'Feedback Provided') return 'Feedback Provided'
  if (typeof details?.writtenFeedback === 'string' && details.writtenFeedback.trim()) {
    return 'Feedback Provided'
  }
  if (submission?.feedbackStatus === 'Feedback Provided') return 'Feedback Provided'
  if (typeof submission?.feedback === 'string' && submission.feedback.trim()) {
    return 'Feedback Provided'
  }
  return 'Pending Feedback'
}

export function buildFeedbackPayload({
  writtenFeedback = '',
  improvementSuggestions = '',
  marks = '',
  grade = '',
  status,
} = {}) {
  const hasMarks = marks !== '' && marks !== null && marks !== undefined
  const payload = {
    writtenFeedback: String(writtenFeedback).trim(),
    improvementSuggestions: String(improvementSuggestions).trim(),
    marks: hasMarks ? Number(marks) : null,
    grade: String(grade).trim(),
  }
  if (status !== undefined && status !== '') {
    payload.status = status
  }
  return payload
}
