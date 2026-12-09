export interface AvailabilitySlot {
  startTime: string
  endTime: string
}

export interface AvailabilityService {
  slug: string
  title: string
  price: number
  durationMin: number
}

export interface AvailabilitySchedule extends AvailabilitySlot {
  breakStart: string | null
  breakEnd: string | null
  isClosed: boolean
  custom: boolean
}

export interface DayAvailability {
  date: string
  service: AvailabilityService
  schedule: AvailabilitySchedule
  busy: AvailabilitySlot[]
  slots: AvailabilitySlot[]
}

export interface MonthAvailabilityDay {
  date: string
  isClosed: boolean
  startTime: string
  endTime: string
  breakStart: string | null
  breakEnd: string | null
  custom: boolean
  freeSlots: AvailabilitySlot[]
}

export interface MonthAvailability {
  month: string
  service: AvailabilityService
  days: MonthAvailabilityDay[]
}
