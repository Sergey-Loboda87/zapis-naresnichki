import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../auth.js'
import { prisma } from '../db.js'
import {
  computeStartSlots,
  DEFAULT_DAY_SCHEDULE,
  timeToMinutes,
} from '../lib/availability.js'
import { isSlotConflictError } from '../lib/conflicts.js'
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

const masterMessageSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Напишите сообщение')
    .max(1000, 'Слишком длинное сообщение'),
})

const acceptClientTimeSchema = z.object({
  messageId: z.string().min(1),
})

const rescheduleSchema = z.object({
  date: dateSchema,
  startTime: timeSchema,
})

const confirmDesiredTimeSchema = z.object({
  startTime: timeSchema,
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
            comment: true,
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

async function loadAvailability(dateIso: string, excludeRequestId?: string) {
  const data = await loadDayData(dateIso)
  const schedule = schedulePayload(data.scheduleDay)

  const blocked = data.busyBlocks.map((block) => ({
    startTime: block.startTime,
    endTime: block.endTime,
  }))
  const occupiedStartTimes = data.slots
    .filter(
      (slot) =>
        slot.status === 'CONFIRMED' && slot.requestId !== excludeRequestId,
    )
    .map((slot) => slot.startTime)

  return {
    ...data,
    schedule,
    blocked,
    occupiedStartTimes,
    freeSlots: computeStartSlots(schedule, blocked, occupiedStartTimes),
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
      desiredTime: true,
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
          createdAt: true,
        },
      },
      messages: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          author: true,
          text: true,
          proposedDate: true,
          proposedStartTime: true,
          proposedEndTime: true,
          acceptedAt: true,
          createdAt: true,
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
          comment: slot.request.comment,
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

      const availability = await loadAvailability(date, request.params.id)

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
          .filter(
            (slot) =>
              slot.status === 'CONFIRMED' &&
              slot.requestId !== request.params.id,
          )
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

        const conflict = await prisma.requestSlot.findFirst({
          where: {
            date: dateFromIso(slot.date),
            status: 'CONFIRMED',
            startTime: slot.startTime,
            requestId: { not: item.id },
          },
          select: { id: true },
        })

        if (conflict) {
          return reply.code(400).send({
            message: 'Это время уже занято. Выберите другое время.',
          })
        }

        newSlots.push({
          requestId: item.id,
          date: dateFromIso(slot.date),
          startTime: slot.startTime,
          endTime: slot.startTime,
          startMin: timeToMinutes(slot.startTime),
          endMin: timeToMinutes(slot.startTime),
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
        body: `${input.map((slot) => `${slot.date} ${slot.startTime}`).join(', ')} · ${item.service.title}`,
        url: `/sent/${item.publicToken}`,
        tag: `slots-${item.id}`,
      })

      return findMasterRequest(item.id)
    },
  )

  app.post<{ Params: { id: string } }>(
    '/api/master/requests/:id/messages',
    { preHandler: authenticate },
    async (request, reply) => {
      const parsed = masterMessageSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply
          .code(400)
          .send({ message: parsed.error.issues[0]?.message ?? 'Проверьте данные' })
      }

      const item = await prisma.request.findUnique({
        where: { id: request.params.id },
        select: { id: true, status: true, publicToken: true },
      })

      if (!item) {
        return reply.code(404).send({ message: 'Заявка не найдена' })
      }

      if (item.status === 'CANCELLED') {
        return reply.code(409).send({ message: 'Заявка отменена' })
      }

      await prisma.requestMessage.create({
        data: {
          requestId: item.id,
          author: 'MASTER',
          text: parsed.data.text,
        },
      })

      notifyClient(item.id, {
        title: 'Сообщение от мастера',
        body: parsed.data.text,
        url: `/sent/${item.publicToken}`,
        tag: `message-${item.id}`,
      })

      return findMasterRequest(item.id)
    },
  )

  app.post<{ Params: { id: string } }>(
    '/api/master/requests/:id/accept-client-time',
    { preHandler: authenticate },
    async (request, reply) => {
      const parsed = acceptClientTimeSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.code(400).send({ message: 'Выберите предложение' })
      }

      const item = await prisma.request.findUnique({
        where: { id: request.params.id },
        select: {
          id: true,
          status: true,
          publicToken: true,
          service: { select: { durationMin: true } },
        },
      })

      if (!item) {
        return reply.code(404).send({ message: 'Заявка не найдена' })
      }

      if (item.status === 'CANCELLED') {
        return reply.code(409).send({ message: 'Заявка отменена' })
      }

      const currentConfirmed = await prisma.requestSlot.findFirst({
        where: { requestId: item.id, status: 'CONFIRMED' },
        select: { id: true },
      })
      const isReschedule = Boolean(currentConfirmed)

      const message = await prisma.requestMessage.findFirst({
        where: {
          id: parsed.data.messageId,
          requestId: item.id,
          author: 'CLIENT',
        },
        select: {
          id: true,
          proposedDate: true,
          proposedStartTime: true,
          acceptedAt: true,
        },
      })

      if (!message) {
        return reply.code(404).send({ message: 'Предложение не найдено' })
      }

      if (!message.proposedDate || !message.proposedStartTime) {
        return reply
          .code(400)
          .send({ message: 'В сообщении нет предложенного времени' })
      }

      if (message.acceptedAt) {
        return reply
          .code(409)
          .send({ message: 'Это предложение уже принято' })
      }

      const dateIso = isoFromDate(message.proposedDate)

      if (dateIso < todayIso()) {
        return reply.code(400).send({ message: 'Дата уже прошла' })
      }

      const proposedStartTime = message.proposedStartTime as string
      const conflict = await prisma.requestSlot.findFirst({
        where: {
          date: message.proposedDate,
          status: 'CONFIRMED',
          startTime: proposedStartTime,
          requestId: { not: item.id },
        },
        select: { id: true },
      })

      if (conflict) {
        return reply.code(409).send({
          message: 'Это время уже занято. Предложите другое.',
        })
      }

      const match = { startTime: proposedStartTime }

      try {
        await prisma.$transaction([
          prisma.requestSlot.deleteMany({
            where: { requestId: item.id },
          }),
          prisma.requestSlot.create({
            data: {
              requestId: item.id,
              date: message.proposedDate,
              startTime: match.startTime,
              endTime: match.startTime,
              startMin: timeToMinutes(match.startTime),
              endMin: timeToMinutes(match.startTime),
              status: 'CONFIRMED',
            },
          }),
          prisma.requestMessage.update({
            where: { id: message.id },
            data: { acceptedAt: new Date() },
          }),
          prisma.requestMessage.create({
            data: {
              requestId: item.id,
              author: 'MASTER',
              text: isReschedule
                ? 'Подтверждаю перенос записи'
                : 'Подтверждаю это время',
            },
          }),
          prisma.request.update({
            where: { id: item.id },
            data: { status: 'CONFIRMED' },
          }),
        ])
      } catch (error) {
        if (isSlotConflictError(error)) {
          return reply.code(409).send({
            message: 'Это время уже занято. Предложите другое.',
          })
        }

        throw error
      }

      notifyClient(item.id, {
        title: isReschedule ? 'Запись перенесена' : 'Запись подтверждена',
        body: `${dateIso}, ${match.startTime}`,
        url: `/sent/${item.publicToken}`,
        tag: `confirmed-${item.id}`,
      })

      return findMasterRequest(item.id)
    },
  )

  app.post<{ Params: { id: string } }>(
    '/api/master/requests/:id/confirm-desired-time',
    { preHandler: authenticate },
    async (request, reply) => {
      const parsed = confirmDesiredTimeSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.code(400).send({ message: 'Укажите корректное время' })
      }

      const item = await prisma.request.findUnique({
        where: { id: request.params.id },
        select: {
          id: true,
          status: true,
          publicToken: true,
          desiredDate: true,
          service: { select: { title: true } },
        },
      })

      if (!item) {
        return reply.code(404).send({ message: 'Заявка не найдена' })
      }

      if (item.status === 'CANCELLED') {
        return reply.code(409).send({ message: 'Заявка отменена' })
      }

      if (item.status === 'CONFIRMED') {
        return reply.code(409).send({ message: 'Заявка уже подтверждена' })
      }

      const dateIso = isoFromDate(item.desiredDate)

      if (dateIso < todayIso()) {
        return reply.code(400).send({ message: 'Дата уже прошла' })
      }

      const { startTime } = parsed.data
      const conflict = await prisma.requestSlot.findFirst({
        where: {
          date: item.desiredDate,
          status: 'CONFIRMED',
          startTime,
          requestId: { not: item.id },
        },
        select: { id: true },
      })

      if (conflict) {
        return reply.code(409).send({
          message: 'Это время уже занято. Предложите другое время.',
        })
      }

      try {
        await prisma.$transaction([
          prisma.requestSlot.deleteMany({ where: { requestId: item.id } }),
          prisma.requestSlot.create({
            data: {
              requestId: item.id,
              date: item.desiredDate,
              startTime,
              endTime: startTime,
              startMin: timeToMinutes(startTime),
              endMin: timeToMinutes(startTime),
              status: 'CONFIRMED',
            },
          }),
          prisma.requestMessage.create({
            data: {
              requestId: item.id,
              author: 'MASTER',
              text: `Подтверждаю запись на ${dateIso}, ${startTime}`,
            },
          }),
          prisma.request.update({
            where: { id: item.id },
            data: { status: 'CONFIRMED' },
          }),
        ])
      } catch (error) {
        if (isSlotConflictError(error)) {
          return reply.code(409).send({
            message: 'Это время уже занято. Предложите другое время.',
          })
        }

        throw error
      }

      notifyClient(item.id, {
        title: 'Запись подтверждена',
        body: `${dateIso}, ${startTime}`,
        url: `/sent/${item.publicToken}`,
        tag: `confirmed-${item.id}`,
      })

      return findMasterRequest(item.id)
    },
  )

  app.post<{ Params: { id: string } }>(
    '/api/master/requests/:id/reschedule',
    { preHandler: authenticate },
    async (request, reply) => {
      const parsed = rescheduleSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply
          .code(400)
          .send({ message: parsed.error.issues[0]?.message ?? 'Проверьте данные' })
      }

      const input = parsed.data
      const item = await prisma.request.findUnique({
        where: { id: request.params.id },
        select: {
          id: true,
          status: true,
          publicToken: true,
          service: { select: { durationMin: true } },
          slots: {
            where: { status: 'CONFIRMED' },
            select: { id: true },
          },
        },
      })

      if (!item) {
        return reply.code(404).send({ message: 'Заявка не найдена' })
      }

      if (item.status === 'CANCELLED') {
        return reply.code(409).send({ message: 'Заявка отменена' })
      }

      if (item.status !== 'CONFIRMED' || item.slots.length === 0) {
        return reply
          .code(409)
          .send({ message: 'Перенести можно только подтверждённую запись' })
      }

      if (input.date < todayIso()) {
        return reply.code(400).send({ message: 'Дата уже прошла' })
      }

      const conflict = await prisma.requestSlot.findFirst({
        where: {
          date: dateFromIso(input.date),
          status: 'CONFIRMED',
          startTime: input.startTime,
          requestId: { not: item.id },
        },
        select: { id: true },
      })

      if (conflict) {
        return reply.code(409).send({
          message: 'Это время уже занято. Выберите другое время.',
        })
      }

      const match = { startTime: input.startTime }

      try {
        await prisma.$transaction([
          prisma.requestSlot.deleteMany({
            where: { requestId: item.id },
          }),
          prisma.requestSlot.create({
            data: {
              requestId: item.id,
              date: dateFromIso(input.date),
              startTime: match.startTime,
              endTime: match.startTime,
              startMin: timeToMinutes(match.startTime),
              endMin: timeToMinutes(match.startTime),
              status: 'CONFIRMED',
            },
          }),
          prisma.requestMessage.create({
            data: {
              requestId: item.id,
              author: 'MASTER',
              text: `Переношу запись на ${input.date}, ${match.startTime}`,
            },
          }),
        ])
      } catch (error) {
        if (isSlotConflictError(error)) {
          return reply.code(409).send({
            message: 'Это время уже занято. Выберите другой слот.',
          })
        }

        throw error
      }

      notifyClient(item.id, {
        title: 'Запись перенесена',
        body: `${input.date}, ${match.startTime}`,
        url: `/sent/${item.publicToken}`,
        tag: `confirmed-${item.id}`,
      })

      return findMasterRequest(item.id)
    },
  )
}
