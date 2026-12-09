import type {
  DayAvailability,
  MonthAvailability,
} from '@/types/availability'
import { api } from './client'

export async function fetchServiceAvailability(slug: string, date: string) {
  const { data } = await api.get<DayAvailability>(
    `/services/${encodeURIComponent(slug)}/availability`,
    { params: { date } },
  )
  return data
}

export async function fetchServiceMonthAvailability(
  slug: string,
  month: string,
) {
  const { data } = await api.get<MonthAvailability>(
    `/services/${encodeURIComponent(slug)}/availability`,
    { params: { month } },
  )
  return data
}
