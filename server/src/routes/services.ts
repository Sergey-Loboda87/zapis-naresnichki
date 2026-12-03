import type { FastifyInstance } from 'fastify'
import { prisma } from '../db.js'

export async function servicesRoutes(app: FastifyInstance) {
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
}
