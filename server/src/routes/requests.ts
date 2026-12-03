import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../db.js'
import { notifyMaster } from '../lib/push.js'

const createRequestSchema = z.object({
  serviceSlug: z.string().min(1),
  clientName: z.string().trim().min(2, 'Укажите имя').max(100),
  contact: z
    .string()
    .trim()
    .min(5, 'Укажите телефон или мессенджер')
    .max(100),
  desiredDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Некорректная дата'),
  comment: z.string().trim().max(500).optional(),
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
        },
      },
    },
  })
}

const confirmSlotSchema = z.object({
  slotId: z.string().min(1),
})

function isSlotConflictError(error: unknown) {
  if (!error || typeof error !== 'object') return false

  const code = (error as { code?: string }).code
  const message = error instanceof Error ? error.message : ''

  return (
    code === 'P2004' ||
    message.includes('request_slots_confirmed_no_overlap')
  )
}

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
        desiredDate: new Date(`${input.desiredDate}T00:00:00.000Z`),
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
        `Желаемая дата: ${input.desiredDate}`,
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
}
