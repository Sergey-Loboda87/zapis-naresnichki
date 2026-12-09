import 'dotenv/config'
import Fastify, { type FastifyError } from 'fastify'
import cors from '@fastify/cors'
import jwt from '@fastify/jwt'
import { availabilityRoutes } from './routes/availability.js'
import { masterRoutes } from './routes/master.js'
import { pushRoutes } from './routes/push.js'
import { requestsRoutes } from './routes/requests.js'
import { scheduleRoutes } from './routes/schedule.js'
import { servicesRoutes } from './routes/services.js'

export async function buildApp() {
  const app = Fastify({ logger: true })

  await app.register(cors, { origin: true })

  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret) {
    throw new Error('JWT_SECRET is not set')
  }
  await app.register(jwt, { secret: jwtSecret })

  app.setErrorHandler((error: FastifyError, request, reply) => {
    request.log.error(error)
    const statusCode = error.statusCode ?? 500

    return reply.code(statusCode).send({
      message: statusCode >= 500 ? 'Внутренняя ошибка сервера' : error.message,
    })
  })

  await app.register(servicesRoutes)
  await app.register(availabilityRoutes)
  await app.register(requestsRoutes)
  await app.register(masterRoutes)
  await app.register(scheduleRoutes)
  await app.register(pushRoutes)

  return app
}
