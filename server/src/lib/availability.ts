const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

export interface TimeRange {
  startTime: string
  endTime: string
}

export interface DaySchedule {
  startTime: string
  endTime: string
  breakStart: string | null
  breakEnd: string | null
  isClosed: boolean
}

export const DEFAULT_DAY_SCHEDULE: DaySchedule = {
  startTime: '09:00',
  endTime: '22:00',
  breakStart: null,
  breakEnd: null,
  isClosed: false,
}

export const STANDARD_SLOT_STARTS = ['09:00', '11:30', '14:30', '18:00']

export function isTime(value: string) {
  return TIME_PATTERN.test(value)
}

export function timeToMinutes(value: string) {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

export function minutesToTime(value: number) {
  const hours = Math.floor(value / 60)
  const minutes = value % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

function subtractIntervals(
  work: { start: number; end: number },
  blocks: Array<{ start: number; end: number }>,
) {
  let free = [work]

  for (const block of blocks) {
    const next: typeof free = []

    for (const interval of free) {
      if (block.end <= interval.start || block.start >= interval.end) {
        next.push(interval)
        continue
      }

      if (block.start > interval.start) {
        next.push({
          start: interval.start,
          end: Math.min(block.start, interval.end),
        })
      }

      if (block.end < interval.end) {
        next.push({
          start: Math.max(block.end, interval.start),
          end: interval.end,
        })
      }
    }

    free = next
  }

  return free
    .filter((interval) => interval.end > interval.start)
    .sort((a, b) => a.start - b.start)
}

function freeIntervals(schedule: DaySchedule, blocked: TimeRange[]) {
  if (schedule.isClosed) return []

  const workStart = timeToMinutes(schedule.startTime)
  const workEnd = timeToMinutes(schedule.endTime)

  if (workEnd <= workStart) return []

  const blocks = blocked.map((range) => ({
    start: timeToMinutes(range.startTime),
    end: timeToMinutes(range.endTime),
  }))

  if (schedule.breakStart && schedule.breakEnd) {
    blocks.push({
      start: timeToMinutes(schedule.breakStart),
      end: timeToMinutes(schedule.breakEnd),
    })
  }

  return subtractIntervals({ start: workStart, end: workEnd }, blocks)
}

export function computeStartSlots(
  schedule: DaySchedule,
  blocked: TimeRange[],
  occupiedStartTimes: string[] = [],
): TimeRange[] {
  if (schedule.isClosed) return []

  const intervals = freeIntervals(schedule, blocked)
  const occupied = new Set(occupiedStartTimes)

  return STANDARD_SLOT_STARTS.flatMap((startTime) => {
    if (occupied.has(startTime)) return []

    const start = timeToMinutes(startTime)
    const fits = intervals.some(
      (interval) => start >= interval.start && start < interval.end,
    )

    return fits ? [{ startTime, endTime: startTime }] : []
  })
}

export function findAvailableStart(
  schedule: DaySchedule,
  blocked: TimeRange[],
  occupiedStartTimes: string[],
  startTime: string,
): TimeRange | null {
  if (schedule.isClosed || !isTime(startTime)) {
    return null
  }

  if (occupiedStartTimes.includes(startTime)) return null

  const start = timeToMinutes(startTime)
  const fits = freeIntervals(schedule, blocked).some(
    (interval) => start >= interval.start && start < interval.end,
  )

  return fits ? { startTime, endTime: startTime } : null
}
