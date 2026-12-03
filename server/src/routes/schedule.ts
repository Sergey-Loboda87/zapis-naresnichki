import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../auth.js'
import { prisma } from '../db.js'
import {
  computeFreeSlots,
  DEFAULT_DAY_SCHEDULE,
  timeToMinutes,
} from '../lib/availability.js'
import { notifyClient } from '../lib/push.js'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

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

const dateSchema = z.string().refine(isIsoDate, 'Некорректная дата')
const timeSchema = z.string().regex(TIME_PATTERN, 'Некорректное время')

const scheduleBodySchema = z.object({
  startTime: timeSchema,
  endTime: timeSchema,
  breakStart: timeSchema.nullable().optional(),
  breakEnd: timeSchema.nullable().optional(),
  isClosed: z.boolean().optional(),
  note: z.string().trim().max(300).nullable().optional(),
})

const busyBlockSchema = z.object({
  date: dateSchema,
  startTime: timeSchema,
  endTime: timeSchema,
  reason: z.string().trim().max(200).nullable().optional(),
})

const proposeSchema = z.object({
  slots: z
    .array(
      z.object({
        date: dateSchema,
        startTime: timeSchema,
      }),
    )
    .min(1, 'Выберите хотя бы один слот')
    .max(4, 'Можно предложить не больше 4 слотов'),
})

function todayIso() {
  const now = new Date()
  const offset = now.getTimezoneOffset()
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10)
}

interface ScheduleDayRecord {
  startTime: string
  endTime: string
  breakStart: string | null
  breakEnd: string | null
  isClosed: boolean
  note: string | null
}

function schedulePayload(day: ScheduleDayRecord | null) {
  if (!day) {
    return { ...DEFAULT_DAY_SCHEDULE, note: null, custom: false }
  }

  return {
    startTime: day.startTime,
    endTime: day.endTime,
    breakStart: day.breakStart,
    breakEnd: day.breakEnd,
    isClosed: day.isClosed,
    note: day.note,
    custom: true,
  }
}

function loadDayData(dateIso: string) {
  const date = dateFromIso(dateIso)

  return Promise.all([
    prisma.scheduleDay.findUnique({ where: { date } }),
    prisma.busyBlock.findMany({
      where: { date },
      orderBy: { startTime: 'asc' },
    }),
    prisma.requestSlot.findMany({
      where: { date },
      orderBy: { startTime: 'asc' },
      include: {
        request: {
          select: {
            clientName: true,
            service: { select: { title: true } },
          },
        },
      },
    }),
  ]).then(([scheduleDay, busyBlocks, slots]) => ({
    scheduleDay,
    busyBlocks,
    slots,
  }))
}

async function loadAvailability(dateIso: string, durationMin: number) {
  const data = await loadDayData(dateIso)
  const schedule = schedulePayload(data.scheduleDay)

  const blocked = [
    ...data.busyBlocks.map((block) => ({
      startTime: block.startTime,
      endTime: block.endTime,
    })),
    ...data.slots
      .filter((slot) => slot.status === 'CONFIRMED')
      .map((slot) => ({
        startTime: slot.startTime,
        endTime: slot.endTime,
      })),
  ]

  return {
    ...data,
    schedule,
    freeSlots: computeFreeSlots(schedule, blocked, durationMin),
  }
}

function findMasterRequest(id: string) {
  return prisma.request.findUnique({
    where: { id },
    select: {
      id: true,
      clientName: true,
      contact: true,
      desiredDate: true,
      comment: true,
      status: true,
      createdAt: true,
      service: {
        select: {
          slug: true,
          title: true,
          price: true,
          durationMin: true,
        },
      },
      slots: {
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        select: {
          id: true,
          date: true,
          startTime: true,
          endTime: true,
          status: true,
        },
      },
    },
  })
}

export async function scheduleRoutes(app: FastifyInstance) {
  app.get<{ Querystring: { month?: string } }>(
    '/api/master/schedule',
    { preHandler: authenticate },
    async (request, reply) => {
      const month = request.query.month

      if (!month || !MONTH_PATTERN.test(month)) {
        return reply
          .code(400)
          .send({ message: 'Укажите месяц в формате ГГГГ-ММ' })
      }

      const [year, monthNumber] = month.split('-').map(Number)
      const from = new Date(Date.UTC(year, monthNumber - 1, 1))
      const to = new Date(Date.UTC(year, monthNumber, 1))

      const [scheduleDays, busyBlocks, slots] = await Promise.all([
        prisma.scheduleDay.findMany({
          where: { date: { gte: from, lt: to } },
        }),
        prisma.busyBlock.findMany({
          where: { date: { gte: from, lt: to } },
          select: { date: true },
        }),
        prisma.requestSlot.findMany({
          where: { date: { gte: from, lt: to } },
          select: { date: true, status: true },
        }),
      ])

      const days = new Map<
        string,
        {
          date: string
          isClosed: boolean
          startTime: string
          endTime: string
          custom: boolean
          busyCount: number
          confirmedCount: number
          proposedCount: number
        }
      >()

      const ensureDay = (dateIso: string) => {
        let day = days.get(dateIso)

        if (!day) {
          day = {
            date: dateIso,
            isClosed: false,
            startTime: DEFAULT_DAY_SCHEDULE.startTime,
            endTime: DEFAULT_DAY_SCHEDULE.endTime,
            custom: false,
            busyCount: 0,
            confirmedCount: 0,
            proposedCount: 0,
          }
          days.set(dateIso, day)
        }

        return day
      }

      for (const scheduleDay of scheduleDays) {
        const day = ensureDay(isoFromDate(scheduleDay.date))
        day.isClosed = scheduleDay.isClosed
        day.startTime = scheduleDay.startTime
        day.endTime = scheduleDay.endTime
        day.custom = true
      }

      for (const block of busyBlocks) {
        ensureDay(isoFromDate(block.date)).busyCount += 1
      }

      for (const slot of slots) {
        const day = ensureDay(isoFromDate(slot.date))

        if (slot.status === 'CONFIRMED') day.confirmedCount += 1
        else day.proposedCount += 1
      }

      return {
        month,
        days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
      }
    },
  )

  app.get<{ Params: { date: string } }>(
    '/api/master/schedule/:date',
    { preHandler: authenticate },
    async (request, reply) => {
      if (!isIsoDate(request.params.date)) {
        return reply.code(400).send({ message: 'Некорректная дата' })
      }

      const data = await loadDayData(request.params.date)

      return {
        date: request.params.date,
        schedule: schedulePayload(data.scheduleDay),
        busyBlocks: data.busyBlocks.map((block) => ({
          id: block.id,
          startTime: block.startTime,
          endTime: block.endTime,
          reason: block.reason,
        })),
        slots: data.slots.map((slot) => ({
          id: slot.id,
          requestId: slot.requestId,
          clientName: slot.request.clientName,
          serviceTitle: slot.request.service.title,
          startTime: slot.startTime,
          endTime: slot.endTime,
          status: slot.status,
        })),
      }
    },
  )

  app.put<{ Params: { date: string } }>(
    '/api/master/schedule/:date',
    { preHandler: authenticate },
    async (request, reply) => {
      if (!isIsoDate(request.params.date)) {
        return reply.code(400).send({ message: 'Некорректная дата' })
      }

      const parsed = scheduleBodySchema.safeParse(request.body)

      if (!parsed.success) {
        return reply
          .code(400)
          .send({ message: parsed.error.issues[0]?.message ?? 'Проверьте данные' })
      }

      const { startTime, endTime, isClosed = false } = parsed.data
      const breakStart = parsed.data.breakStart ?? null
      const breakEnd = parsed.data.breakEnd ?? null
      const note = parsed.data.note || null

      if (!isClosed) {
        if (timeToMinutes(startTime) >= timeToMinutes(endTime)) {
          return reply
            .code(400)
            .send({ message: 'Начало рабочего дня должно быть раньше окончания' })
        }

        if (Boolean(breakStart) !== Boolean(breakEnd)) {
          return reply
            .code(400)
            .send({ message: 'Укажите начало и конец перерыва' })
        }

        if (breakStart && breakEnd) {
          if (timeToMinutes(breakStart) >= timeToMinutes(breakEnd)) {
            return reply
              .code(400)
              .send({ message: 'Начало перерыва должно быть раньше окончания' })
          }

          if (
            timeToMinutes(breakStart) < timeToMinutes(startTime) ||
            timeToMinutes(breakEnd) > timeToMinutes(endTime)
          ) {
            return reply
              .code(400)
              .send({ message: 'Перерыв должен быть внутри рабочего дня' })
          }
        }
      }

      const date = dateFromIso(request.params.date)
      const isDefault =
        !isClosed &&
        startTime === DEFAULT_DAY_SCHEDULE.startTime &&
        endTime === DEFAULT_DAY_SCHEDULE.endTime &&
        !breakStart &&
        !breakEnd &&
        !note

      if (isDefault) {
        await prisma.scheduleDay.deleteMany({ where: { date } })
      } else {
        await prisma.scheduleDay.upsert({
          where: { date },
          create: {
            date,
            startTime,
            endTime,
            breakStart,
            breakEnd,
            isClosed,
            note,
          },
          update: {
            startTime,
            endTime,
            breakStart,
            breakEnd,
            isClosed,
            note,
          },
        })
      }

      const saved = await prisma.scheduleDay.findUnique({ where: { date } })
      return schedulePayload(saved)
    },
  )

  app.post(
    '/api/master/busy-blocks',
    { preHandler: authenticate },
    async (request, reply) => {
      const parsed = busyBlockSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply
          .code(400)
          .send({ message: parsed.error.issues[0]?.message ?? 'Проверьте данные' })
      }

      const input = parsed.data

      if (timeToMinutes(input.startTime) >= timeToMinutes(input.endTime)) {
        return reply
          .code(400)
          .send({ message: 'Начало должно быть раньше окончания' })
      }

      return prisma.busyBlock.create({
        data: {
          date: dateFromIso(input.date),
          startTime: input.startTime,
          endTime: input.endTime,
          reason: input.reason || null,
        },
      })
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/api/master/busy-blocks/:id',
    { preHandler: authenticate },
    async (request, reply) => {
      const result = await prisma.busyBlock.deleteMany({
        where: { id: request.params.id },
      })

      if (result.count === 0) {
        return reply.code(404).send({ message: 'Блок не найден' })
      }

      return { ok: true }
    },
  )

  app.get<{ Params: { id: string } }>(
    '/api/master/requests/:id',
    { preHandler: authenticate },
    async (request, reply) => {
      const item = await findMasterRequest(request.params.id)

      if (!item) {
        return reply.code(404).send({ message: 'Заявка не найдена' })
      }

      return item
    },
  )

  app.get<{ Params: { id: string }; Querystring: { date?: string } }>(
    '/api/master/requests/:id/free-slots',
    { preHandler: authenticate },
    async (request, reply) => {
      const date = request.query.date

      if (!date || !isIsoDate(date)) {
        return reply.code(400).send({ message: 'Укажите корректную дату' })
      }

      const item = await prisma.request.findUnique({
        where: { id: request.params.id },
        select: {
          service: { select: { title: true, durationMin: true } },
        },
      })

      if (!item) {
        return reply.code(404).send({ message: 'Заявка не найдена' })
      }

      const availability = await loadAvailability(
        date,
        item.service.durationMin,
      )

      return {
        date,
        serviceTitle: item.service.title,
        durationMin: item.service.durationMin,
        schedule: availability.schedule,
        busy: availability.busyBlocks.map((block) => ({
          startTime: block.startTime,
          endTime: block.endTime,
          reason: block.reason,
        })),
        confirmed: availability.slots
          .filter((slot) => slot.status === 'CONFIRMED')
          .map((slot) => ({
            startTime: slot.startTime,
            endTime: slot.endTime,
            clientName: slot.request.clientName,
          })),
        slots: availability.freeSlots,
      }
    },
  )

  app.post<{ Params: { id: string } }>(
    '/api/master/requests/:id/slots',
    { preHandler: authenticate },
    async (request, reply) => {
      const parsed = proposeSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply
          .code(400)
          .send({ message: parsed.error.issues[0]?.message ?? 'Проверьте данные' })
      }

      const item = await prisma.request.findUnique({
        where: { id: request.params.id },
        select: {
          id: true,
          status: true,
          publicToken: true,
          service: { select: { title: true, durationMin: true } },
        },
      })

      if (!item) {
        return reply.code(404).send({ message: 'Заявка не найдена' })
      }

      if (item.status === 'CONFIRMED') {
        return reply.code(409).send({ message: 'Заявка уже подтверждена' })
      }

      if (item.status === 'CANCELLED') {
        return reply.code(409).send({ message: 'Заявка отменена' })
      }

      const input = parsed.data.slots
      const uniqueKeys = new Set(
        input.map((slot) => `${slot.date}T${slot.startTime}`),
      )

      if (uniqueKeys.size !== input.length) {
        return reply.code(400).send({ message: 'Слоты не должны повторяться' })
      }

      const today = todayIso()
      const availabilityByDate = new Map<
        string,
        Awaited<ReturnType<typeof loadAvailability>>
      >()
      const newSlots: Array<{
        requestId: string
        date: Date
        startTime: string
        endTime: string
        startMin: number
        endMin: number
      }> = []

      for (const slot of input) {
        if (slot.date < today) {
          return reply
            .code(400)
            .send({ message: 'Нельзя предложить прошедшее время' })
        }

        if (!availabilityByDate.has(slot.date)) {
          availabilityByDate.set(
            slot.date,
            await loadAvailability(slot.date, item.service.durationMin),
          )
        }

        const match = availabilityByDate
          .get(slot.date)
          ?.freeSlots.find((free) => free.startTime === slot.startTime)

        if (!match) {
          return reply.code(400).send({
            message: 'Выбранное время уже недоступно — обновите список',
          })
        }

        newSlots.push({
          requestId: item.id,
          date: dateFromIso(slot.date),
          startTime: match.startTime,
          endTime: match.endTime,
          startMin: timeToMinutes(match.startTime),
          endMin: timeToMinutes(match.endTime),
        })
      }

      await prisma.$transaction([
        prisma.requestSlot.deleteMany({
          where: { requestId: item.id, status: 'PROPOSED' },
        }),
        prisma.requestSlot.createMany({ data: newSlots }),
        prisma.request.update({
          where: { id: item.id },
          data: { status: 'SLOTS_PROPOSED' },
        }),
      ])

      notifyClient(item.id, {
        title: 'Мастер предложил время',
        body: `Выберите удобный слот: ${item.service.title}`,
        url: `/sent/${item.publicToken}`,
        tag: `slots-${item.id}`,
      })

      return findMasterRequest(item.id)
    },
  )
}
