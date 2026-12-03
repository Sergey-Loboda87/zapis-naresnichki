import type { BrowserPushSubscription } from '@/lib/push'
import { api } from './client'

export type PushAudience = 'CLIENT' | 'MASTER'

export async function fetchPushPublicKey() {
  const { data } = await api.get<{ publicKey: string | null }>(
    '/push/public-key',
  )
  return data.publicKey
}

export async function subscribePush(
  audience: PushAudience,
  subscription: BrowserPushSubscription,
  token?: string,
) {
  await api.post('/push/subscriptions', { audience, token, subscription })
}

export async function unsubscribePush(
  audience: PushAudience,
  endpoint: string,
  token?: string,
) {
  await api.delete('/push/subscriptions', {
    data: { audience, endpoint, token },
  })
}

export async function fetchPushStatus(
  audience: PushAudience,
  endpoint: string,
  token?: string,
) {
  const { data } = await api.post<{ enabled: boolean }>(
    '/push/subscriptions/status',
    { audience, endpoint, token },
  )
  return data.enabled
}
