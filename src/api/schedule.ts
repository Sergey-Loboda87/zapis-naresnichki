import type { MasterRequestDetail } from '@/types/request'
import type {
  BusyBlock,
  DayAvailability,
  MonthSchedule,
  ScheduleDay,
  ScheduleDayDetail,
} from '@/types/schedule'
import { api } from './client'

export async function fetchMasterRequest(id: string) {
  const { data } = await api.get<MasterRequestDetail>(
    `/master/requests/${encodeURIComponent(id)}`,
  )
  return data
}

export async function fetchMonthSchedule(month: string) {
  const { data } = await api.get<MonthSchedule>('/master/schedule', {
    params: { month },
  })
  return data
}

export async function fetchScheduleDay(date: string) {
  const { data } = await api.get<ScheduleDayDetail>(
    `/master/schedule/${encodeURIComponent(date)}`,
  )
  return data
}

export interface SaveScheduleDayInput {
  startTime: string
  endTime: string
  breakStart: string | null
  breakEnd: string | null
  isClosed: boolean
  note: string | null
}

export async function saveScheduleDay(
  date: string,
  input: SaveScheduleDayInput,
) {
  const { data } = await api.put<ScheduleDay>(
    `/master/schedule/${encodeURIComponent(date)}`,
    input,
  )
  return data
}

export interface CreateBusyBlockInput {
  date: string
  startTime: string
  endTime: string
  reason?: string | null
}

export async function createBusyBlock(input: CreateBusyBlockInput) {
  const { data } = await api.post<BusyBlock>('/master/busy-blocks', input)
  return data
}

export async function deleteBusyBlock(id: string) {
  await api.delete(`/master/busy-blocks/${encodeURIComponent(id)}`)
}

export async function fetchFreeSlots(requestId: string, date: string) {
  const { data } = await api.get<DayAvailability>(
    `/master/requests/${encodeURIComponent(requestId)}/free-slots`,
    { params: { date } },
  )
  return data
}

export async function proposeRequestSlots(
  requestId: string,
  slots: Array<{ date: string; startTime: string }>,
) {
  const { data } = await api.post<MasterRequestDetail>(
    `/master/requests/${encodeURIComponent(requestId)}/slots`,
    { slots },
  )
  return data
}

export async function sendMasterMessage(requestId: string, text: string) {
  const { data } = await api.post<MasterRequestDetail>(
    `/master/requests/${encodeURIComponent(requestId)}/messages`,
    { text },
  )
  return data
}

export async function acceptClientTime(requestId: string, messageId: string) {
  const { data } = await api.post<MasterRequestDetail>(
    `/master/requests/${encodeURIComponent(requestId)}/accept-client-time`,
    { messageId },
  )
  return data
}

export async function confirmMasterDesiredTime(
  requestId: string,
  startTime: string,
) {
  const { data } = await api.post<MasterRequestDetail>(
    `/master/requests/${encodeURIComponent(requestId)}/confirm-desired-time`,
    { startTime },
  )
  return data
}

export async function rescheduleMasterRequest(
  requestId: string,
  input: { date: string; startTime: string },
) {
  const { data } = await api.post<MasterRequestDetail>(
    `/master/requests/${encodeURIComponent(requestId)}/reschedule`,
    input,
  )
  return data
}
