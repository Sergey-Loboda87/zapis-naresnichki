import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../db.js'
import {
  minutesToTime,
  STANDARD_SLOT_STARTS,
  timeToMinutes,
} from '../lib/availability.js'
import { isSlotConflictError } from '../lib/conflicts.js'
import { notifyMaster } from '../lib/push.js'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

function dateFromIso(value: string) {
  return new Date(`${value}T00:00:00.000Z`)
}

function isIsoDate(value: string) {
  if (!DATE_PATTERN.test(value)) return false

  const date = dateFromIso(value)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

const createRequestSchema = z.object({
  serviceSlug: z.string().min(1),
  clientName: z.string().trim().min(2, 'Укажите имя').max(100),
  contact: z
    .string()
    .trim()
    .min(5, 'Укажите телефон или мессенджер')
    .max(100),
  desiredDate: z.string().refine(isIsoDate, 'Некорректная дата'),
  desiredTime: z
    .string()
    .refine((value) => STANDARD_SLOT_STARTS.includes(value), 'Недопустимое время')
    .optional(),
  comment: z.string().trim().max(500).optional(),
})

const clientMessageSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Напишите сообщение')
    .max(1000, 'Слишком длинное сообщение'),
  proposedDate: z.string().refine(isIsoDate, 'Некорректная дата').optional(),
  proposedStartTime: z
    .string()
    .regex(TIME_PATTERN, 'Некорректное время')
    .optional(),
})

function todayIso() {
  const now = new Date()
  const offset = now.getTimezoneOffset()
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10)
}

function findPublicRequest(token: string) {
  return prisma.request.findUnique({
    where: { publicToken: token },
    select: {
      publicToken: true,
      clientName: true,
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
          photoUrl: true,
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

const confirmSlotSchema = z.object({
  slotId: z.string().min(1),
})

const cancelRequestSchema = z.object({
  reason: z.string().trim().max(500).optional(),
})

export async function requestsRoutes(app: FastifyInstance) {
  app.post('/api/requests', async (request, reply) => {
    const parsed = createRequestSchema.safeParse(request.body)

    if (!parsed.success) {
      return reply.code(400).send({
        message: parsed.error.issues[0]?.message ?? 'Проверьте данные',
      })
    }

    const input = parsed.data

    if (input.desiredDate < todayIso()) {
      return reply.code(400).send({ message: 'Дата не может быть в прошлом' })
    }

    const service = await prisma.service.findUnique({
      where: { slug: input.serviceSlug },
    })

    if (!service || !service.active) {
      return reply.code(404).send({ message: 'Услуга не найдена' })
    }

    const created = await prisma.request.create({
      data: {
        serviceId: service.id,
        clientName: input.clientName,
        contact: input.contact,
        desiredDate: dateFromIso(input.desiredDate),
        desiredTime: input.desiredTime ?? null,
        comment: input.comment || null,
      },
      select: { id: true, publicToken: true, status: true },
    })

    notifyMaster(
      {
        title: 'Новая заявка',
        body: `${input.clientName} · ${service.title}`,
        url: `/master/requests/${created.id}`,
        tag: `request-${created.id}`,
      },
      [
        'Новая заявка',
        input.clientName,
        service.title,
        `Желаемая дата: ${input.desiredDate}${input.desiredTime ? `, ${input.desiredTime}` : ''}`,
        `Контакт: ${input.contact}`,
      ].join('\n'),
    )

    return reply.code(201).send({
      token: created.publicToken,
      status: created.status,
    })
  })

  app.get<{ Params: { token: string } }>(
    '/api/requests/:token',
    async (request, reply) => {
      const item = await findPublicRequest(request.params.token)

      if (!item) {
        return reply.code(404).send({ message: 'Заявка не найдена' })
      }

      return item
    },
  )

  app.post<{ Params: { token: string } }>(
    '/api/requests/:token/cancel',
    async (request, reply) => {
      const parsed = cancelRequestSchema.safeParse(request.body ?? {})

      if (!parsed.success) {
        return reply
          .code(400)
          .send({ message: parsed.error.issues[0]?.message ?? 'Проверьте данные' })
      }

      const item = await prisma.request.findUnique({
        where: { publicToken: request.params.token },
        select: {
          id: true,
          status: true,
          clientName: true,
          service: { select: { title: true } },
        },
      })

      if (!item) {
        return reply.code(404).send({ message: 'Заявка не найдена' })
      }

      if (item.status === 'CANCELLED') {
        return reply.code(409).send({ message: 'Заявка уже отменена' })
      }

      const reason = parsed.data.reason

      await prisma.$transaction([
        prisma.requestSlot.deleteMany({ where: { requestId: item.id } }),
        prisma.requestMessage.create({
          data: {
            requestId: item.id,
            author: 'CLIENT',
            text: reason
              ? `Клиент отменил заявку: ${reason}`
              : 'Клиент отменил заявку',
          },
        }),
        prisma.request.update({
          where: { id: item.id },
          data: { status: 'CANCELLED' },
        }),
      ])

      notifyMaster(
        {
          title: 'Клиент отменил заявку',
          body: `${item.clientName} · ${item.service.title}`,
          url: `/master/requests/${item.id}`,
          tag: `cancelled-${item.id}`,
        },
        [
          'Клиент отменил заявку',
          item.clientName,
          item.service.title,
          reason ? `Причина: ${reason}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      )

      return findPublicRequest(request.params.token)
    },
  )

  app.post<{ Params: { token: string } }>(
    '/api/requests/:token/confirm-slot',
    async (request, reply) => {
      const parsed = confirmSlotSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.code(400).send({ message: 'Выберите слот' })
      }

      const item = await prisma.request.findUnique({
        where: { publicToken: request.params.token },
        select: {
          id: true,
          status: true,
          clientName: true,
          service: { select: { title: true } },
          slots: {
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

      if (!item) {
        return reply.code(404).send({ message: 'Заявка не найдена' })
      }

      if (item.status !== 'SLOTS_PROPOSED') {
        return reply.code(409).send({
          message:
            item.status === 'CONFIRMED'
              ? 'Запись уже подтверждена'
              : 'Слоты ещё не предложены',
        })
      }

      const slot = item.slots.find(
        (value) =>
          value.id === parsed.data.slotId && value.status === 'PROPOSED',
      )

      if (!slot) {
        return reply.code(404).send({ message: 'Слот не найден' })
      }

      const conflict = await prisma.requestSlot.findFirst({
        where: {
          date: slot.date,
          status: 'CONFIRMED',
          startTime: { lt: slot.endTime },
          endTime: { gt: slot.startTime },
        },
        select: { id: true },
      })

      if (conflict) {
        return reply.code(409).send({
          message: 'Это время уже занято. Выберите другой слот.',
        })
      }

      try {
        await prisma.$transaction([
          prisma.requestSlot.update({
            where: { id: slot.id },
            data: { status: 'CONFIRMED' },
          }),
          prisma.requestSlot.deleteMany({
            where: { requestId: item.id, status: 'PROPOSED' },
          }),
          prisma.request.update({
            where: { id: item.id },
            data: { status: 'CONFIRMED' },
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

      const slotDate = slot.date.toISOString().slice(0, 10)

      notifyMaster(
        {
          title: 'Запись подтверждена',
          body: `${item.clientName} · ${item.service.title}`,
          url: `/master/requests/${item.id}`,
          tag: `confirmed-${item.id}`,
        },
        [
          'Клиент подтвердил запись',
          item.clientName,
          item.service.title,
          `${slotDate} ${slot.startTime}–${slot.endTime}`,
        ].join('\n'),
      )

      return findPublicRequest(request.params.token)
    },
  )

  app.post<{ Params: { token: string } }>(
    '/api/requests/:token/messages',
    async (request, reply) => {
      const parsed = clientMessageSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply
          .code(400)
          .send({ message: parsed.error.issues[0]?.message ?? 'Проверьте данные' })
      }

      const input = parsed.data

      if (Boolean(input.proposedDate) !== Boolean(input.proposedStartTime)) {
        return reply
          .code(400)
          .send({ message: 'Укажите дату и время предложения' })
      }

      if (
        input.proposedStartTime &&
        !STANDARD_SLOT_STARTS.includes(input.proposedStartTime)
      ) {
        return reply
          .code(400)
          .send({ message: 'Выберите одно из стандартных времён' })
      }

      if (input.proposedDate && input.proposedDate < todayIso()) {
        return reply
          .code(400)
          .send({ message: 'Дата не может быть в прошлом' })
      }

      const item = await prisma.request.findUnique({
        where: { publicToken: request.params.token },
        select: {
          id: true,
          status: true,
          clientName: true,
          service: { select: { title: true, durationMin: true } },
        },
      })

      if (!item) {
        return reply.code(404).send({ message: 'Заявка не найдена' })
      }

      if (item.status === 'CANCELLED') {
        return reply.code(409).send({ message: 'Заявка отменена' })
      }

      const isRescheduleRequest =
        Boolean(input.proposedStartTime) && item.status === 'CONFIRMED'

      let proposedEndTime: string | null = null

      if (input.proposedStartTime) {
        const endMin =
          timeToMinutes(input.proposedStartTime) + item.service.durationMin

        if (endMin > 23 * 60 + 59) {
          return reply
            .code(400)
            .send({ message: 'Услуга не помещается в этот день' })
        }

        proposedEndTime = minutesToTime(endMin)
      }

      await prisma.$transaction(async (tx) => {
        await tx.requestMessage.create({
          data: {
            requestId: item.id,
            author: 'CLIENT',
            text: input.text,
            proposedDate: input.proposedDate
              ? dateFromIso(input.proposedDate)
              : null,
            proposedStartTime: input.proposedStartTime ?? null,
            proposedEndTime,
          },
        })

        if (input.proposedStartTime && item.status !== 'CONFIRMED') {
          await tx.request.update({
            where: { id: item.id },
            data: { status: 'IN_PROGRESS' },
          })
        }
      })

      const proposalText = input.proposedStartTime
        ? `\nПредлагает: ${input.proposedDate} ${input.proposedStartTime}–${proposedEndTime}`
        : ''

      const notificationTitle = isRescheduleRequest
        ? 'Клиент просит перенести запись'
        : input.proposedStartTime
          ? 'Клиент предлагает время'
          : 'Сообщение от клиента'

      notifyMaster(
        {
          title: notificationTitle,
          body: `${item.clientName}: ${input.text}`,
          url: `/master/requests/${item.id}`,
          tag: `message-${item.id}`,
        },
        [
          notificationTitle,
          item.clientName,
          item.service.title,
          `${input.text}${proposalText}`,
        ].join('\n'),
      )

      return findPublicRequest(request.params.token)
    },
  )
}
