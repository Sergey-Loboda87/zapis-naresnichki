import type { FastifyInstance } from 'fastify'
import { prisma } from '../db.js'
import {
  computeStartSlots,
  DEFAULT_DAY_SCHEDULE,
  type DaySchedule,
} from '../lib/availability.js'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

function dateFromIso(value: string) {
  return new Date(`${value}T00:00:00.000Z`)
}

function isoFromDate(value: Date) {
  return value.toISOString().slice(0, 10)
}

function isIsoDate(value: string) {
  if (!DATE_PATTERN.test(value)) return false

  const date = dateFromIso(value)
  return !Number.isNaN(date.getTime()) && isoFromDate(date) === value
}

function monthDates(month: string) {
  const [year, monthNumber] = month.split('-').map(Number)
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()

  return Array.from(
    { length: days },
    (_, index) =>
      `${month}-${String(index + 1).padStart(2, '0')}`,
  )
}

interface ScheduleRecord {
  startTime: string
  endTime: string
  breakStart: string | null
  breakEnd: string | null
  isClosed: boolean
}

function scheduleFromRecord(day: ScheduleRecord | undefined): DaySchedule {
  if (!day) return DEFAULT_DAY_SCHEDULE

  return {
    startTime: day.startTime,
    endTime: day.endTime,
    breakStart: day.breakStart,
    breakEnd: day.breakEnd,
    isClosed: day.isClosed,
  }
}

export async function availabilityRoutes(app: FastifyInstance) {
  app.get<{
    Params: { slug: string }
    Querystring: { date?: string; month?: string }
  }>('/api/services/:slug/availability', async (request, reply) => {
    const { slug } = request.params
    const { date, month } = request.query

    if (date && month) {
      return reply
        .code(400)
        .send({ message: 'Укажите либо дату, либо месяц' })
    }

    if (!date && !month) {
      return reply
        .code(400)
        .send({ message: 'Укажите дату или месяц' })
    }

    if (date && !isIsoDate(date)) {
      return reply.code(400).send({ message: 'Некорректная дата' })
    }

    if (month && !MONTH_PATTERN.test(month)) {
      return reply
        .code(400)
        .send({ message: 'Укажите месяц в формате ГГГГ-ММ' })
    }

    const service = await prisma.service.findUnique({
      where: { slug },
      select: {
        slug: true,
        title: true,
        price: true,
        durationMin: true,
        active: true,
      },
    })

    if (!service || !service.active) {
      return reply.code(404).send({ message: 'Услуга не найдена' })
    }

    const serviceInfo = {
      slug: service.slug,
      title: service.title,
      price: service.price,
      durationMin: service.durationMin,
    }

    if (date) {
      const dayDate = dateFromIso(date)
      const [scheduleDay, busyBlocks, confirmedSlots] = await Promise.all([
        prisma.scheduleDay.findUnique({ where: { date: dayDate } }),
        prisma.busyBlock.findMany({
          where: { date: dayDate },
          orderBy: { startTime: 'asc' },
          select: { startTime: true, endTime: true },
        }),
        prisma.requestSlot.findMany({
          where: { date: dayDate, status: 'CONFIRMED' },
          orderBy: { startTime: 'asc' },
          select: { startTime: true },
        }),
      ])

      const schedule = scheduleFromRecord(scheduleDay ?? undefined)
      const occupiedStartTimes = confirmedSlots.map((slot) => slot.startTime)
      const busy = [
        ...busyBlocks,
        ...confirmedSlots.map((slot) => ({
          startTime: slot.startTime,
          endTime: slot.startTime,
        })),
      ]

      return {
        date,
        service: serviceInfo,
        schedule: {
          ...schedule,
          custom: Boolean(scheduleDay),
        },
        busy,
        slots: computeStartSlots(schedule, busyBlocks, occupiedStartTimes),
      }
    }

    const monthValue = month as string
    const [year, monthNumber] = monthValue.split('-').map(Number)
    const from = new Date(Date.UTC(year, monthNumber - 1, 1))
    const to = new Date(Date.UTC(year, monthNumber, 1))

    const [scheduleDays, busyBlocks, confirmedSlots] = await Promise.all([
      prisma.scheduleDay.findMany({
        where: { date: { gte: from, lt: to } },
      }),
      prisma.busyBlock.findMany({
        where: { date: { gte: from, lt: to } },
        select: { date: true, startTime: true, endTime: true },
      }),
      prisma.requestSlot.findMany({
        where: {
          date: { gte: from, lt: to },
          status: 'CONFIRMED',
        },
        select: { date: true, startTime: true },
      }),
    ])

    const schedules = new Map(
      scheduleDays.map((day) => [isoFromDate(day.date), day]),
    )
    const busyByDate = new Map<
      string,
      Array<{ startTime: string; endTime: string }>
    >()

    for (const block of busyBlocks) {
      const key = isoFromDate(block.date)
      const items = busyByDate.get(key) ?? []
      items.push({ startTime: block.startTime, endTime: block.endTime })
      busyByDate.set(key, items)
    }

    const occupiedByDate = new Map<string, string[]>()

    for (const slot of confirmedSlots) {
      const key = isoFromDate(slot.date)
      const items = occupiedByDate.get(key) ?? []
      items.push(slot.startTime)
      occupiedByDate.set(key, items)
    }

    return {
      month: monthValue,
      service: serviceInfo,
      days: monthDates(monthValue).map((dayIso) => {
        const day = schedules.get(dayIso)
        const schedule = scheduleFromRecord(day)
        const busy = busyByDate.get(dayIso) ?? []

        return {
          date: dayIso,
          isClosed: schedule.isClosed,
          startTime: schedule.startTime,
          endTime: schedule.endTime,
          breakStart: schedule.breakStart,
          breakEnd: schedule.breakEnd,
          custom: Boolean(day),
          freeSlots: computeStartSlots(
            schedule,
            busy,
            occupiedByDate.get(dayIso) ?? [],
          ),
        }
      }),
    }
  })
}
