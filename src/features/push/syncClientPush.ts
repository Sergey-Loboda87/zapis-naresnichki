import { fetchPushPublicKey, subscribePush } from '@/api/push'
import {
  getPushSubscription,
  isPushSupported,
  subscribeBrowserPush,
} from '@/lib/push'
import { getRequestTokens } from '@/lib/requestTokens'

const OPTOUT_KEY = 'client_push_optout'

export function isClientPushOptedOut() {
  return localStorage.getItem(OPTOUT_KEY) === '1'
}

export function setClientPushOptedOut(value: boolean) {
  if (value) {
    localStorage.setItem(OPTOUT_KEY, '1')
  } else {
    localStorage.removeItem(OPTOUT_KEY)
  }
}

export async function syncClientPush(tokens?: string[]) {
  try {
    if (!isPushSupported() || isClientPushOptedOut()) return
    if (Notification.permission !== 'granted') return

    const targets = (tokens ?? getRequestTokens()).filter(Boolean)
    if (targets.length === 0) return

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
