import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '@/api/client'
import {
  fetchPushPublicKey,
  fetchPushStatus,
  subscribePush,
  unsubscribePush,
  type PushAudience,
} from '@/api/push'
import {
  getPushSubscription,
  isPushSupported,
  subscribeBrowserPush,
  type BrowserPushSubscription,
} from '@/lib/push'
import {
  isClientPushOptedOut,
  setClientPushOptedOut,
  syncClientPush,
} from './syncClientPush'

export type PushSetupState =
  | 'checking'
  | 'unsupported'
  | 'unconfigured'
  | 'disabled'
  | 'enabled'

export function usePushSetup(audience: PushAudience, token?: string) {
  const [state, setState] = useState<PushSetupState>('checking')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [publicKey, setPublicKey] = useState<string | null>(null)
  const [subscription, setSubscription] =
    useState<BrowserPushSubscription | null>(null)

  useEffect(() => {
    let cancelled = false

    async function init() {
      if (!isPushSupported()) {
        if (!cancelled) setState('unsupported')
        return
      }

      try {
        const key = await fetchPushPublicKey()

        if (!key) {
          if (!cancelled) setState('unconfigured')
          return
        }

        if (!cancelled) setPublicKey(key)

        const current = await getPushSubscription()

        if (!cancelled) setSubscription(current)

        if (!current) {
          if (!cancelled) setState('disabled')
          return
        }

        if (audience === 'CLIENT') {
          if (isClientPushOptedOut()) {
            if (!cancelled) setState('disabled')
            return
          }

          if (token && Notification.permission === 'granted') {
            await subscribePush(audience, current, token)

            if (!cancelled) setState('enabled')
            return
          }
        }

        const enabled = await fetchPushStatus(
          audience,
          current.endpoint,
          token,
        )

        if (!cancelled) setState(enabled ? 'enabled' : 'disabled')
      } catch (reason) {
        if (!cancelled) {
          setError(getErrorMessage(reason))
          setState('disabled')
        }
      }
    }

    void init()

    return () => {
      cancelled = true
    }
  }, [audience, token])

  const enable = useCallback(async () => {
    setBusy(true)
    setError(null)

    try {
      const key = publicKey ?? (await fetchPushPublicKey())

      if (!key) {
        setState('unconfigured')
        return
      }

      setPublicKey(key)

      const nextSubscription = await subscribeBrowserPush(key)

      await subscribePush(audience, nextSubscription, token)

      if (audience === 'CLIENT') {
        setClientPushOptedOut(false)
        await syncClientPush()
      }

      setSubscription(nextSubscription)
      setState('enabled')
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }, [audience, publicKey, token])

  const disable = useCallback(async () => {
    setBusy(true)
    setError(null)

    try {
      const endpoint =
        subscription?.endpoint ??
        (await getPushSubscription())?.endpoint

      if (audience === 'CLIENT') {
        setClientPushOptedOut(true)

        if (endpoint) {
          await unsubscribePush(audience, endpoint)
        }
      } else if (endpoint) {
        await unsubscribePush(audience, endpoint, token)
      }

      setState('disabled')
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }, [audience, subscription, token])

  return { state, busy, error, enable, disable }
}
