import Fastify, { type FastifyError } from 'fastify'
import cors from '@fastify/cors'
import { prisma } from './db.js'

const app = Fastify({ logger: true })

await app.register(cors, { origin: true })

app.get('/api/health', async () => ({ status: 'ok' }))

app.get('/api/services', async () => {
  return prisma.service.findMany({
    where: { active: true },
    orderBy: { sortOrder: 'asc' },
  })
})

app.get<{ Params: { slug: string } }>(
  '/api/services/:slug',
  async (request, reply) => {
    const service = await prisma.service.findUnique({
      where: { slug: request.params.slug },
    })

    if (!service || !service.active) {
      return reply.code(404).send({ message: 'Услуга не найдена' })
    }

    return service
  },
)

app.setErrorHandler((error: FastifyError, request, reply) => {
  request.log.error(error)
  const statusCode = error.statusCode ?? 500

  return reply.code(statusCode).send({
    message:
      statusCode >= 500 ? 'Внутренняя ошибка сервера' : error.message,
  })
})

const port = Number(process.env.PORT ?? 3001)

try {
  await app.listen({ port, host: '0.0.0.0' })
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
