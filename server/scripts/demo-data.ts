import { prisma } from '../src/db.js'

const DEMO_PREFIX = 'Демо'
const DEMO_NAME = 'Демо: Екатерина'
const DEMO_NOTE = 'Демо'
const DEMO_CONTACT = '+7 900 123-45-67'

function todayIso() {
  const now = new Date()
  const offset = now.getTimezoneOffset()
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10)
}

function addDaysIso(iso: string, days: number) {
  const date = new Date(`${iso}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function dateFromIso(value: string) {
  return new Date(`${value}T00:00:00.000Z`)
}

async function removeRequestIdsFromPushSubscriptions(ids: string[]) {
  if (ids.length === 0) return

  const subscriptions = await prisma.pushSubscription.findMany({
    select: { id: true, audience: true, requestIds: true },
  })

  for (const subscription of subscriptions) {
    const requestIds = subscription.requestIds.filter(
      (id) => !ids.includes(id),
    )

    if (requestIds.length === subscription.requestIds.length) continue

    if (requestIds.length === 0 && subscription.audience === 'CLIENT') {
      await prisma.pushSubscription.delete({ where: { id: subscription.id } })
    } else {
      await prisma.pushSubscription.update({
        where: { id: subscription.id },
        data: { requestIds },
      })
    }
  }
}

async function removeDemoData() {
  const demoRequests = await prisma.request.findMany({
    where: { clientName: { startsWith: `${DEMO_PREFIX}:` } },
    select: { id: true },
  })

  await prisma.request.deleteMany({
    where: { id: { in: demoRequests.map((item) => item.id) } },
  })

  await removeRequestIdsFromPushSubscriptions(
    demoRequests.map((item) => item.id),
  )

  const busy = await prisma.busyBlock.deleteMany({
    where: { reason: { startsWith: DEMO_PREFIX } },
  })

  const days = await prisma.scheduleDay.deleteMany({
    where: { note: DEMO_NOTE },
  })

  return {
    requests: demoRequests.length,
    busyBlocks: busy.count,
    scheduleDays: days.count,
  }
}

async function findFreeDemoDate() {
  const start = todayIso()

  for (let offset = 1; offset <= 60; offset += 1) {
    const iso = addDaysIso(start, offset)
    const date = dateFromIso(iso)

    const [schedule, busy, slot] = await Promise.all([
      prisma.scheduleDay.findUnique({ where: { date } }),
      prisma.busyBlock.findFirst({ where: { date } }),
      prisma.requestSlot.findFirst({ where: { date } }),
    ])

    if (!schedule && !busy && !slot) return iso
  }

  throw new Error('Не найден свободный день для демонстрации')
}

async function prepare() {
  const removed = await removeDemoData()
  const demoDate = await findFreeDemoDate()
  const date = dateFromIso(demoDate)

  await prisma.scheduleDay.create({
    data: {
      date,
      startTime: '09:00',
      endTime: '22:00',
      isClosed: false,
      note: DEMO_NOTE,
    },
  })

  await prisma.busyBlock.create({
    data: {
      date,
      startTime: '12:00',
      endTime: '13:00',
      reason: 'Демо: обед',
    },
  })

  const service = await prisma.service.findUnique({
    where: { slug: 'classic' },
  })

  if (!service) {
    throw new Error('Услуга classic не найдена — выполните npm run db:seed')
  }

  const request = await prisma.request.create({
    data: {
      serviceId: service.id,
      clientName: DEMO_NAME,
      contact: DEMO_CONTACT,
      desiredDate: date,
      desiredTime: '14:30',
      comment: 'Демонстрационная заявка для показа',
    },
    select: { id: true, publicToken: true },
  })

  console.log('')
  console.log('Демонстрация подготовлена')
  console.log(`  Дата:            ${demoDate}`)
  console.log(`  Заявка:          ${DEMO_NAME}`)
  console.log(`  Клиент:          /sent/${request.publicToken}`)
  console.log(`  Мастер:          /master/requests/${request.id}`)
  console.log(`  Очищено ранее:   заявок ${removed.requests}, блоков ${removed.busyBlocks}, дней ${removed.scheduleDays}`)
  console.log('')
  console.log(`DEMO_DATE=${demoDate}`)
  console.log(`DEMO_REQUEST_ID=${request.id}`)
  console.log(`DEMO_REQUEST_TOKEN=${request.publicToken}`)
}

async function clean() {
  const removed = await removeDemoData()

  console.log('')
  console.log('Демонстрационные данные удалены')
  console.log(`  Заявок:     ${removed.requests}`)
  console.log(`  Блоков:     ${removed.busyBlocks}`)
  console.log(`  Дней:       ${removed.scheduleDays}`)
  console.log('')
}

const command = process.argv[2]

try {
  if (command === 'prepare') {
    await prepare()
  } else if (command === 'clean') {
    await clean()
  } else {
    console.error('Использование: tsx scripts/demo-data.ts <prepare|clean>')
    process.exitCode = 1
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
