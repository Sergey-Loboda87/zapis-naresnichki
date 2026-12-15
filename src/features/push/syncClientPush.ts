import { fetchPushPublicKey, subscribePush } from '@/api/push'
import {
  getPushSubscription,
  isPushSupported,
  subscribeBrowserPush,
} from '@/lib/push'
import { getRequestTokens } from '@/lib/requestTokens'

export function requestClientPushPermission() {
  try {
    if (!isPushSupported()) return
    if (Notification.permission === 'default') {
      void Notification.requestPermission()
    }
  } catch {
    // Запрос разрешения не должен мешать работе приложения.
  }
}

export async function syncClientPush(tokens?: string[]) {
  try {
    if (!isPushSupported()) return

    const targets = (tokens ?? getRequestTokens()).filter(Boolean)
    if (targets.length === 0) return

    if (Notification.permission === 'default') {
      await Notification.requestPermission()
    }

    if (Notification.permission !== 'granted') return

    let subscription = await getPushSubscription()

    if (!subscription) {
      const publicKey = await fetchPushPublicKey()
      if (!publicKey) return
      subscription = await subscribeBrowserPush(publicKey)
    }

    const current = subscription

    await Promise.all(
      targets.map((token) => subscribePush('CLIENT', current, token)),
    )
  } catch {
    // Автоподписка не должна мешать работе приложения.
  }
}
