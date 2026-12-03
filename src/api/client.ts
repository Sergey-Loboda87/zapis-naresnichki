import axios from 'axios'

export const MASTER_TOKEN_KEY = 'master_token'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  timeout: 15_000,
})

export function getMasterToken() {
  return localStorage.getItem(MASTER_TOKEN_KEY)
}

export function setMasterToken(token: string) {
  localStorage.setItem(MASTER_TOKEN_KEY, token)
}

export function clearMasterToken() {
  localStorage.removeItem(MASTER_TOKEN_KEY)
}

api.interceptors.request.use((config) => {
  const token = getMasterToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined
    return data?.message ?? error.message
  }

  if (error instanceof Error) {
    return error.message
  }

  return 'Не удалось выполнить запрос'
}

export function isUnauthorized(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 401
}

export function isNotFound(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 404
}

export function isNetworkError(error: unknown) {
  return axios.isAxiosError(error) && !error.response
}
