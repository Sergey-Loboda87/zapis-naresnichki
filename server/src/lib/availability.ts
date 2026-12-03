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
  startTime: '10:00',
  endTime: '19:00',
  breakStart: null,
  breakEnd: null,
  isClosed: false,
}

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

export function computeFreeSlots(
  schedule: DaySchedule,
  blocked: TimeRange[],
  durationMin: number,
  stepMin = 30,
): TimeRange[] {
  if (schedule.isClosed || durationMin <= 0) return []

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

  const freeIntervals = subtractIntervals(
    { start: workStart, end: workEnd },
    blocks,
  )

  const slots: TimeRange[] = []

  for (const interval of freeIntervals) {
    let start = interval.start

    while (start + durationMin <= interval.end) {
      slots.push({
        startTime: minutesToTime(start),
        endTime: minutesToTime(start + durationMin),
      })
      start += stepMin
    }
  }

  return slots
}
