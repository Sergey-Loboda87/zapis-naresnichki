import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { prisma } from '../db.js'
import { getVapidPublicKey } from '../lib/push.js'

const audienceSchema = z.enum(['CLIENT', 'MASTER'])

const subscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
})

const subscribeSchema = z.object({
  audience: audienceSchema,
  token: z.string().min(1).optional(),
  subscription: subscriptionSchema,
})

const unsubscribeSchema = z.object({
  audience: audienceSchema,
  token: z.string().min(1).optional(),
  endpoint: z.string().url(),
})

const statusSchema = z.object({
  audience: audienceSchema,
  token: z.string().min(1).optional(),
  endpoint: z.string().url(),
})

async function authorize(
  request: FastifyRequest,
  audience: 'CLIENT' | 'MASTER',
) {
  if (audience === 'MASTER') {
    try {
      await request.jwtVerify()
    } catch {
      return false
    }
  }

  return true
}

async function resolveRequestId(
  audience: 'CLIENT' | 'MASTER',
  token: string | undefined,
) {
  if (audience === 'MASTER') return { requestId: null }

  if (!token) {
    return { error: 'Не указан токен заявки' as const }
  }

  const item = await prisma.request.findUnique({
    where: { publicToken: token },
    select: { id: true },
  })

  if (!item) {
    return { error: 'Заявка не найдена' as const }
  }

  return { requestId: item.id }
}

export async function pushRoutes(app: FastifyInstance) {
  app.get('/api/push/public-key', async () => ({
    publicKey: getVapidPublicKey(),
  }))

  app.post('/api/push/subscriptions', async (request, reply) => {
    const parsed = subscribeSchema.safeParse(request.body)

    if (!parsed.success) {
      return reply
        .code(400)
        .send({ message: parsed.error.issues[0]?.message ?? 'Проверьте данные' })
    }

    const { audience, token, subscription } = parsed.data

    if (!(await authorize(request, audience))) {
      return reply.code(401).send({ message: 'Требуется вход мастера' })
    }

    const resolved = await resolveRequestId(audience, token)

    if ('error' in resolved) {
      return reply.code(audience === 'CLIENT' ? 404 : 400).send({
        message: resolved.error,
      })
    }

    const { requestId } = resolved
    const userAgent = request.headers['user-agent'] ?? null
    const existing = await prisma.pushSubscription.findUnique({
      where: {
        endpoint_audience: {
          endpoint: subscription.endpoint,
          audience,
        },
      },
    })

    if (existing) {
      const requestIds = requestId
        ? Array.from(new Set([...existing.requestIds, requestId]))
        : existing.requestIds

      await prisma.pushSubscription.update({
        where: { id: existing.id },
        data: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
          requestIds,
          userAgent,
        },
      })
    } else {
      await prisma.pushSubscription.create({
        data: {
          audience,
          endpoint: subscription.endpoint,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
          requestIds: requestId ? [requestId] : [],
          userAgent,
        },
      })
    }

    return { ok: true }
  })

  app.post('/api/push/subscriptions/status', async (request, reply) => {
    const parsed = statusSchema.safeParse(request.body)

    if (!parsed.success) {
      return reply.code(400).send({ message: 'Проверьте данные' })
    }

    const { audience, token, endpoint } = parsed.data

    if (!(await authorize(request, audience))) {
      return reply.code(401).send({ message: 'Требуется вход мастера' })
    }

    const resolved = await resolveRequestId(audience, token)

    if ('error' in resolved) {
      return reply.code(audience === 'CLIENT' ? 404 : 400).send({
        message: resolved.error,
      })
    }

    const existing = await prisma.pushSubscription.findUnique({
      where: { endpoint_audience: { endpoint, audience } },
      select: { requestIds: true },
    })

    if (!existing) {
      return { enabled: false }
    }

    return {
      enabled:
        audience === 'MASTER' ||
        Boolean(
          resolved.requestId &&
            existing.requestIds.includes(resolved.requestId),
        ),
    }
  })

  app.delete('/api/push/subscriptions', async (request, reply) => {
    const parsed = unsubscribeSchema.safeParse(request.body)

    if (!parsed.success) {
      return reply.code(400).send({ message: 'Проверьте данные' })
    }

    const { audience, token, endpoint } = parsed.data

    if (!(await authorize(request, audience))) {
      return reply.code(401).send({ message: 'Требуется вход мастера' })
    }

    if (audience === 'CLIENT' && !token) {
      await prisma.pushSubscription.deleteMany({
        where: { audience: 'CLIENT', endpoint },
      })

      return { ok: true }
    }

    const resolved = await resolveRequestId(audience, token)

    if ('error' in resolved) {
      return reply.code(audience === 'CLIENT' ? 404 : 400).send({
        message: resolved.error,
      })
    }

    const existing = await prisma.pushSubscription.findUnique({
      where: { endpoint_audience: { endpoint, audience } },
    })

    if (!existing) {
      return { ok: true }
    }

    if (audience === 'MASTER' || !resolved.requestId) {
      await prisma.pushSubscription.delete({ where: { id: existing.id } })
      return { ok: true }
    }

    const requestIds = existing.requestIds.filter(
      (id) => id !== resolved.requestId,
    )

    if (requestIds.length === 0) {
      await prisma.pushSubscription.delete({ where: { id: existing.id } })
    } else {
      await prisma.pushSubscription.update({
        where: { id: existing.id },
        data: { requestIds },
      })
    }

    return { ok: true }
  })
}
