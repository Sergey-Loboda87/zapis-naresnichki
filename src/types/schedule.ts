import type { RequestSlotStatus } from './request'

export interface ScheduleDay {
  startTime: string
  endTime: string
  breakStart: string | null
  breakEnd: string | null
  isClosed: boolean
  note: string | null
  custom: boolean
}

export interface BusyBlock {
  id: string
  startTime: string
  endTime: string
  reason: string | null
}

export interface ScheduleSlot {
  id: string
  requestId: string
  clientName: string
  comment: string | null
  serviceTitle: string
  startTime: string
  endTime: string
  status: RequestSlotStatus
}

export interface ScheduleDayDetail {
  date: string
  schedule: ScheduleDay
  busyBlocks: BusyBlock[]
  slots: ScheduleSlot[]
}

export interface MonthDaySummary {
  date: string
  isClosed: boolean
  startTime: string
  endTime: string
  custom: boolean
  busyCount: number
  confirmedCount: number
  proposedCount: number
}

export interface MonthSchedule {
  month: string
  days: MonthDaySummary[]
}

export interface AvailabilityBusy {
  startTime: string
  endTime: string
  reason: string | null
}

export interface AvailabilityConfirmed {
  startTime: string
  endTime: string
  clientName: string
}

export interface DayAvailability {
  date: string
  serviceTitle: string
  durationMin: number
  schedule: ScheduleDay
  busy: AvailabilityBusy[]
  confirmed: AvailabilityConfirmed[]
  slots: Array<{ startTime: string; endTime: string }>
}
