import type { FastifyInstance } from 'fastify'
import { prisma } from '../db.js'
import { notifyClient, notifyMaster } from './push.js'

const MAX_MASTER_BODY_LENGTH = 180

function zonedDateAndTime(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })

  const parts = Object.fromEntries(
    formatter
      .formatToParts(date)
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  )

  return {
    dateIso: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  }
}

function addDaysIso(dateIso: string, days: number) {
  const [year, month, day] = dateIso.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10)
}

function dateFromIso(dateIso: string) {
  return new Date(`${dateIso}T00:00:00.000Z`)
}

function formatMasterBody(
  slots: Array<{
    startTime: string
    request: { clientName: string; service: { title: string } }
  }>,
) {
  const parts: string[] = []

  for (let index = 0; index < slots.length; index += 1) {
    const slot = slots[index]
    const item = `${slot.startTime} — ${slot.request.clientName} · ${slot.request.service.title}`
    const rest = slots.length - index - 1
    const suffix = rest > 0 ? `; ещё ${rest}` : ''
    const candidate = [...parts, item].join('; ')

    if (
      parts.length > 0 &&
      candidate.length + suffix.length > MAX_MASTER_BODY_LENGTH
    ) {
      parts.push(`ещё ${slots.length - index}`)
      break
    }

    parts.push(item)
  }

  return parts.join('; ')
}

export async function sendDailyReminders(tomorrowIso: string) {
  const slots = await prisma.requestSlot.findMany({
    where: {
      status: 'CONFIRMED',
      date: dateFromIso(tomorrowIso),
      request: { status: 'CONFIRMED' },
    },
    orderBy: { startTime: 'asc' },
    select: {
      startTime: true,
      endTime: true,
      request: {
        select: {
          id: true,
          publicToken: true,
          clientName: true,
          contact: true,
          service: { select: { title: true } },
        },
      },
    },
  })

  if (slots.length === 0) return { master: false, clients: 0 }

  const masterLines = slots.map(
    (slot) =>
      `${slot.startTime}–${slot.endTime} — ${slot.request.clientName} (${slot.request.contact}) · ${slot.request.service.title}`,
  )

  notifyMaster(
    {
      title: 'Записи на завтра',
      body: formatMasterBody(slots),
      url: '/master',
      tag: 'daily-reminder',
    },
    `Записи на завтра:\n${masterLines.join('\n')}`,
  )

  let clients = 0

  for (const slot of slots) {
    notifyClient(slot.request.id, {
      title: 'Напоминание о записи',
      body: `Завтра, ${slot.startTime}–${slot.endTime} · ${slot.request.service.title}`,
      url: `/sent/${slot.request.publicToken}`,
      tag: `reminder-${slot.request.id}`,
    })
    clients += 1
  }

  return { master: true, clients }
}

export function startDailyReminders(app: FastifyInstance) {
  const reminderTime = process.env.REMINDER_TIME ?? '09:00'
  const timeZone = process.env.REMINDER_TIMEZONE ?? 'Asia/Vladivostok'

  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderTime)) {
    app.log.warn(
      { reminderTime },
      'REMINDER_TIME должен быть в формате HH:MM — напоминания отключены',
    )
    return () => undefined
  }

  let lastRunDate: string | null = null
  let running = false

  async function tick() {
    if (running) return

    const { dateIso, time } = zonedDateAndTime(new Date(), timeZone)

    if (time !== reminderTime || lastRunDate === dateIso) return

    running = true
    lastRunDate = dateIso

    try {
      const tomorrowIso = addDaysIso(dateIso, 1)
      const result = await sendDailyReminders(tomorrowIso)
      app.log.info(
        { tomorrowIso, timeZone, ...result },
        'Ежедневные напоминания отправлены',
      )
    } catch (error) {
      app.log.error(error, 'Не удалось отправить ежедневные напоминания')
    } finally {
      running = false
    }
  }

  const timer = setInterval(() => {
    void tick()
  }, 30_000)

  timer.unref()
  void tick()

  return () => clearInterval(timer)
}
