import * as webpush from 'web-push'
import { prisma } from '../db.js'

const publicKey = process.env.VAPID_PUBLIC_KEY
const privateKey = process.env.VAPID_PRIVATE_KEY
const subject = process.env.VAPID_SUBJECT ?? 'mailto:master@foxlashes.local'

export const pushConfigured = Boolean(publicKey && privateKey)

if (publicKey && privateKey) {
  webpush.setVapidDetails(subject, publicKey, privateKey)
}

export function getVapidPublicKey() {
  return publicKey ?? null
}

export interface PushPayload {
  title: string
  body: string
  url?: string
  tag?: string
}

type PushAudience = 'CLIENT' | 'MASTER'

async function sendToSubscriptions(
  audience: PushAudience,
  requestId: string | null,
  payload: PushPayload,
) {
  if (!pushConfigured) return

  const subscriptions = await prisma.pushSubscription.findMany({
    where:
      audience === 'MASTER'
        ? { audience: 'MASTER' }
        : { audience: 'CLIENT', requestIds: { has: requestId ?? '' } },
  })

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.p256dh,
              auth: subscription.auth,
            },
          },
          JSON.stringify(payload),
        )
      } catch (error) {
        const statusCode = (error as { statusCode?: number }).statusCode

        if (statusCode === 404 || statusCode === 410) {
          await prisma.pushSubscription
            .delete({ where: { id: subscription.id } })
            .catch(() => undefined)
        }
      }
    }),
  )
}

export async function sendTelegramMessage(text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID

  if (!token || !chatId) return

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
    })
  } catch {
    // Telegram недоступен — push и интерфейс остаются основным каналом.
  }
}

export function notifyMaster(payload: PushPayload, telegramText?: string) {
  void sendToSubscriptions('MASTER', null, payload).catch(() => undefined)

  if (telegramText) {
    void sendTelegramMessage(telegramText)
  }
}

export function notifyClient(requestId: string, payload: PushPayload) {
  void sendToSubscriptions('CLIENT', requestId, payload).catch(() => undefined)
}
