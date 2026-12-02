import apiClient from '../apiClient.js'

export { AUTH_TOKEN_KEY } from '../apiClient.js'

function expectArray(value, label) {
  if (!Array.isArray(value)) throw new Error(`The backend returned an invalid ${label} response.`)
  return value
}

export async function fetchAssignments(config = {}) {
  const { data } = await apiClient.get('/assignments', config)
  return expectArray(data.data, 'assignments')
}

export async function fetchAssignment(id, config = {}) {
  const { data } = await apiClient.get(`/assignments/${id}`, config)
  if (!data.assignment || typeof data.assignment !== 'object') {
    throw new Error('The backend returned an invalid assignment response.')
  }
  return data.assignment
}

export async function fetchMySubmissions(config = {}) {
  const { data } = await apiClient.get('/submissions/my', config)
  return expectArray(data.submissions, 'submissions')
}

export async function fetchSettings(config = {}) {
  const { data } = await apiClient.get('/settings', config)
  if (!Number.isInteger(data.data?.minimumWords)) {
    throw new Error('The backend did not return the configured minimum word count.')
  }
  return data.data
}

export async function createAssignment(assignment, config = {}) {
  const { data } = await apiClient.post('/assignments', assignment, config)
  if (!data.data || typeof data.data !== 'object') {
    throw new Error('The backend returned an invalid created assignment response.')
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
