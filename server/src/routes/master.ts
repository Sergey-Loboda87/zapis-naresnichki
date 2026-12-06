import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../auth.js'
import { prisma } from '../db.js'
import { notifyClient } from '../lib/push.js'

const loginSchema = z.object({
  password: z.string().min(1),
})

const updateStatusSchema = z.object({
  status: z.enum([
    'NEW',
    'IN_PROGRESS',
    'SLOTS_PROPOSED',
    'CONFIRMED',
    'CANCELLED',
  ]),
})

export async function masterRoutes(app: FastifyInstance) {
  app.post('/api/master/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body)

    if (!parsed.success) {
      return reply.code(400).send({ message: 'Введите пароль' })
    }

    const masterPassword = process.env.MASTER_PASSWORD
    if (!masterPassword) {
      throw new Error('MASTER_PASSWORD is not set')
    }

    if (parsed.data.password !== masterPassword) {
      return reply.code(401).send({ message: 'Неверный пароль' })
    }

    const token = await reply.jwtSign(
      { role: 'master' },
      { expiresIn: '12h' },
    )

    return { token }
  })

  app.get(
    '/api/master/requests',
    { preHandler: authenticate },
    async () => {
      const items = await prisma.request.findMany({
        orderBy: { createdAt: 'desc' },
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
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              author: true,
              text: true,
              createdAt: true,
            },
          },
        },
      })

      return items.map(({ messages, ...item }) => ({
        ...item,
        lastMessage: messages[0] ?? null,
      }))
    },
  )

  app.patch<{ Params: { id: string } }>(
    '/api/master/requests/:id/status',
    { preHandler: authenticate },
    async (request, reply) => {
      const parsed = updateStatusSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.code(400).send({ message: 'Некорректный статус' })
      }

      const exists = await prisma.request.findUnique({
        where: { id: request.params.id },
        select: {
          id: true,
          status: true,
          publicToken: true,
          clientName: true,
          service: { select: { title: true } },
        },
      })

      if (!exists) {
        return reply.code(404).send({ message: 'Заявка не найдена' })
      }

      if (
        parsed.data.status === 'CONFIRMED' &&
        exists.status !== 'CONFIRMED'
      ) {
        return reply.code(409).send({
          message:
            'Подтвердить запись можно через слоты или время клиента',
        })
      }

      if (
        exists.status === 'CONFIRMED' &&
        parsed.data.status !== 'CONFIRMED' &&
        parsed.data.status !== 'CANCELLED'
      ) {
        return reply.code(409).send({
          message: 'Подтверждённую запись можно перенести или отменить',
        })
      }

      const updated = await prisma.$transaction(async (tx) => {
        await tx.requestSlot.deleteMany({
          where:
            parsed.data.status === 'SLOTS_PROPOSED'
              ? { requestId: request.params.id, status: 'CONFIRMED' }
              : parsed.data.status === 'CONFIRMED'
                ? { requestId: request.params.id, status: 'PROPOSED' }
                : { requestId: request.params.id },
        })

        if (
          parsed.data.status === 'CANCELLED' &&
          exists.status !== 'CANCELLED'
        ) {
          await tx.requestMessage.create({
            data: {
              requestId: request.params.id,
              author: 'MASTER',
              text: 'Мастер отменил заявку',
            },
          })
        }

        return tx.request.update({
          where: { id: request.params.id },
          data: { status: parsed.data.status },
          select: { id: true, status: true, updatedAt: true },
        })
      })

      if (
        parsed.data.status === 'CANCELLED' &&
        exists.status !== 'CANCELLED'
      ) {
        notifyClient(exists.id, {
          title: 'Мастер отменил заявку',
          body: exists.service.title,
          url: `/sent/${exists.publicToken}`,
          tag: `cancelled-${exists.id}`,
        })
      }

      return updated
    },
  )
}
