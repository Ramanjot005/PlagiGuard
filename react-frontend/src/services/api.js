import apiClient from '../apiClient.js'

export { AUTH_TOKEN_KEY } from '../apiClient.js'

let serverClockOffsetMs = 0

function syncServerClock(serverTime) {
  if (!serverTime) return
  const parsed = Date.parse(serverTime)
  if (!Number.isNaN(parsed)) {
    serverClockOffsetMs = parsed - Date.now()
  }
}

export function getServerNowMs() {
  return Date.now() + serverClockOffsetMs
}

function expectArray(value, label) {
  if (!Array.isArray(value)) throw new Error(`The backend returned an invalid ${label} response.`)
  return value
}

export async function fetchProfile(config = {}) {
  const { data } = await apiClient.get('/auth/profile', config)
  if (!data.data || typeof data.data !== 'object') {
    throw new Error('The backend returned an invalid profile response.')
  }
  return data.data
}

export async function updateProfile(updates, config = {}) {
  const { data } = await apiClient.patch('/auth/profile', updates, config)
  if (!data.data || typeof data.data !== 'object') {
    throw new Error('The backend returned an invalid profile update response.')
  }
  return data.data
}

export async function fetchAssignments(config = {}) {
  const { data } = await apiClient.get('/assignments', config)
  syncServerClock(data.serverTime)
  return expectArray(data.data, 'assignments')
}

export async function fetchAssignment(id, config = {}) {
  const { data } = await apiClient.get(`/assignments/${id}`, config)
  syncServerClock(data.serverTime)
  if (!data.assignment || typeof data.assignment !== 'object') {
    throw new Error('The backend returned an invalid assignment response.')
  }
  return data.assignment
}

export async function createAssignment(assignment, config = {}) {
  const { data } = await apiClient.post('/assignments', assignment, config)
  if (!data.data || typeof data.data !== 'object') {
    throw new Error('The backend returned an invalid created assignment response.')
  }
  return data.data
}

export async function updateAssignment(id, updates, config = {}) {
  const { data } = await apiClient.put(`/assignments/${id}`, updates, config)
  if (!data.data || typeof data.data !== 'object') {
    throw new Error('The backend returned an invalid updated assignment response.')
  }
  return data.data
}

export async function deleteAssignment(id, config = {}) {
  const { data } = await apiClient.delete(`/assignments/${id}`, config)
  if (data.success !== true) {
    throw new Error(data.message || 'Unable to delete assignment.')
  }
  return data
}

export async function fetchMySubmissions(config = {}) {
  const { data } = await apiClient.get('/submissions/my', config)
  return expectArray(data.submissions, 'submissions')
}

export async function fetchAssignmentSubmissions(assignmentId, config = {}) {
  const { data } = await apiClient.get(`/submissions/assignment/${assignmentId}`, config)
  return expectArray(data.submissions, 'assignment submissions')
}

export async function fetchSubmissionDetail(id, config = {}) {
  const { data } = await apiClient.get(`/submissions/${id}`, config)
  syncServerClock(data.serverTime)
  if (!data.submission || typeof data.submission !== 'object') {
    throw new Error('The backend returned an invalid submission response.')
  }
  return {
    submission: data.submission,
    analysis: data.analysis ?? null,
    feedbackDetails: data.feedbackDetails ?? data.submission.feedbackDetails ?? null,
  }
}

export async function fetchSubmissionReports(config = {}) {
  const { data } = await apiClient.get('/submissions/reports', config)
  return expectArray(data.submissions, 'submission reports')
}

export async function fetchMyFeedbacks(config = {}) {
  const { data } = await apiClient.get('/feedback/my', config)
  return expectArray(data.feedbacks, 'feedbacks')
}

export async function fetchSubmissionFeedback(submissionId, config = {}) {
  const { data } = await apiClient.get(`/feedback/submission/${submissionId}`, config)
  if (data.success !== true) {
    throw new Error(data.message || 'Unable to load submission feedback.')
  }
  return {
    feedbackStatus: data.feedbackStatus || 'Pending Feedback',
    feedback: data.feedback ?? null,
  }
}

export async function saveSubmissionFeedback(submissionId, payload, config = {}) {
  const { data } = await apiClient.put(`/feedback/submission/${submissionId}`, payload, config)
  if (data.success !== true || !data.feedback) {
    throw new Error(data.message || 'Unable to save submission feedback.')
  }
  return data
}

export async function gradeSubmission(id, payload, config = {}) {
  const { data } = await apiClient.patch(`/submissions/${id}/grade`, payload, config)
  if (data.success !== true || !data.submission) {
    throw new Error(data.message || 'Unable to save marks and feedback.')
  }
  return data
}

export async function fetchSettings(config = {}) {
  const { data } = await apiClient.get('/settings', config)
  if (!Number.isInteger(data.data?.minimumWords)) {
    throw new Error('The backend did not return the configured minimum word count.')
  }
  return data.data
}

export async function updateSettings(settings, config = {}) {
  const { data } = await apiClient.put('/settings', settings, config)
  if (!data.data || typeof data.data !== 'object') {
    throw new Error('The backend returned an invalid settings update response.')
  }
  return data.data
}

export async function registerStudent(account, config = {}) {
  const { data } = await apiClient.post('/auth/register', account, config)
  if (
    data.success !== true ||
    data.data?.role !== 'student' ||
    typeof data.data.id !== 'string'
  ) {
    throw new Error(data.message || 'The backend returned an invalid registration response.')
  }
  return data.data
}

export async function submitAssignment(submission, config = {}) {
  const { data } = await apiClient.post('/submissions', submission, config)
  if (data.success !== true) throw new Error(data.message || 'The submission was not accepted.')
  return data
}

export async function submitAssignmentFile(assignmentId, file, config = {}) {
  const formData = new FormData()
  formData.append('assignment', assignmentId)
  formData.append('file', file)
  const { data } = await apiClient.post('/submissions', formData, config)
  if (data.success !== true) throw new Error(data.message || 'The file submission was not accepted.')
  return data
}

export async function fetchSimilarityReport(id, params = {}, config = {}) {
  const { data } = await apiClient.get(`/assignments/${id}/similarity-report`, {
    ...config,
    params,
  })
  if (!data.assignment || (data.report !== null && typeof data.report !== 'object')) {
    throw new Error('The backend returned an invalid similarity report response.')
  }
  return data
}

export function getApiErrorMessage(error, fallback = 'The request could not be completed.') {
  return error.response?.data?.message || error.message || fallback
}

export default apiClient
