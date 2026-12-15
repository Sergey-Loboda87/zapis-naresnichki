import 'dotenv/config'
import { buildApp } from './app.js'
import { startDailyReminders } from './lib/reminders.js'

const app = await buildApp()
const port = Number(process.env.PORT ?? 3001)
const host = process.env.HOST ?? '0.0.0.0'

try {
  await app.listen({ port, host })
  startDailyReminders(app)
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
