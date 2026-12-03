import type { Service } from '@/types/service'
import { api } from './client'

export async function fetchServices() {
  const { data } = await api.get<Service[]>('/services')
  return data
}

export async function fetchService(slug: string) {
  const { data } = await api.get<Service>(
    `/services/${encodeURIComponent(slug)}`,
  )
  return data
}
