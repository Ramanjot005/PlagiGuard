import axios from 'axios'

const baseURL = import.meta.env.VITE_API_BASE_URL

if (!baseURL) {
  throw new Error('VITE_API_BASE_URL must be set in the React frontend environment.')
}

const apiClient = axios.create({ baseURL })

export default apiClient
