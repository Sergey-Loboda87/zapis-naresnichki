import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../auth.js'
import { prisma } from '../db.js'

const loginSchema = z.object({
  password: z.string().min(1),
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
      return prisma.request.findMany({
        orderBy: { createdAt: 'desc' },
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
        },
      })
    },
  )
}
