import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../auth.js'
import { prisma } from '../db.js'
import { hashPassword, verifyPassword } from '../lib/password.js'
import { notifyClient } from '../lib/push.js'

const MASTER_ID = 'master'

const loginSchema = z.object({
  password: z.string().min(1),
})

const setupSchema = z.object({
  password: z
    .string()
    .min(8, 'Пароль должен быть не короче 8 символов')
    .max(128, 'Пароль слишком длинный'),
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
  app.get('/api/master/status', async () => {
    const credential = await prisma.masterCredential.findUnique({
      where: { id: MASTER_ID },
      select: { id: true },
    })

    return { initialized: Boolean(credential) }
  })

  app.post('/api/master/setup', async (request, reply) => {
    const parsed = setupSchema.safeParse(request.body)

    if (!parsed.success) {
      return reply.code(400).send({
        message:
          parsed.error.issues[0]?.message ?? 'Некорректный пароль',
      })
    }

    const exists = await prisma.masterCredential.findUnique({
      where: { id: MASTER_ID },
      select: { id: true },
    })

    if (exists) {
      return reply.code(409).send({ message: 'Пароль мастера уже задан' })
    }

    const passwordHash = await hashPassword(parsed.data.password)

    try {
      await prisma.masterCredential.create({
        data: { id: MASTER_ID, passwordHash },
      })
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        return reply.code(409).send({ message: 'Пароль мастера уже задан' })
      }

      throw error
    }

    const token = await reply.jwtSign(
      { role: 'master' },
      { expiresIn: '12h' },
    )

    return { token }
  })

  app.post('/api/master/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body)

    if (!parsed.success) {
      return reply.code(400).send({ message: 'Введите пароль' })
    }

    const credential = await prisma.masterCredential.findUnique({
      where: { id: MASTER_ID },
      select: { passwordHash: true },
    })

    if (!credential) {
      return reply
        .code(409)
        .send({ message: 'Пароль мастера ещё не задан' })
    }

    const valid = await verifyPassword(
      parsed.data.password,
      credential.passwordHash,
    )

    if (!valid) {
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

  app.delete<{ Params: { id: string } }>(
    '/api/master/requests/:id',
    { preHandler: authenticate },
    async (request, reply) => {
      const { id } = request.params

      const exists = await prisma.request.findUnique({
        where: { id },
        select: { id: true },
      })

      if (!exists) {
        return reply.code(404).send({ message: 'Заявка не найдена' })
      }

      await prisma.$transaction(async (tx) => {
        const subscriptions = await tx.pushSubscription.findMany({
          where: { requestIds: { has: id } },
          select: { id: true, audience: true, requestIds: true },
        })

        await tx.request.delete({ where: { id } })

        for (const subscription of subscriptions) {
          const requestIds = subscription.requestIds.filter(
            (value) => value !== id,
          )

          if (requestIds.length === 0 && subscription.audience === 'CLIENT') {
            await tx.pushSubscription.delete({
              where: { id: subscription.id },
            })
          } else {
            await tx.pushSubscription.update({
              where: { id: subscription.id },
              data: { requestIds },
            })
          }
        }
      })

      return reply.code(204).send()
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
