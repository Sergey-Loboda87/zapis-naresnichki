import { useEffect, useState } from 'react'
import {
  flushPendingRequests,
  getPendingRequests,
  PENDING_REQUESTS_EVENT,
} from '@/lib/offlineQueue'

export function useOnlineStatus() {
  const [online, setOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    const handleOnline = () => setOnline(true)
    const handleOffline = () => setOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return online
}

export function useOfflineSync() {
  useEffect(() => {
    const sync = () => {
      void flushPendingRequests()
    }

    sync()

    window.addEventListener('online', sync)
    window.addEventListener('focus', sync)

    const interval = window.setInterval(sync, 60_000)

    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('focus', sync)
      window.clearInterval(interval)
    }
  }, [])
}

export function usePendingRequestsCount() {
  const [count, setCount] = useState(() => getPendingRequests().length)

  useEffect(() => {
    const update = () => setCount(getPendingRequests().length)

    update()

    window.addEventListener(PENDING_REQUESTS_EVENT, update)
    window.addEventListener('online', update)

    return () => {
      window.removeEventListener(PENDING_REQUESTS_EVENT, update)
      window.removeEventListener('online', update)
    }
  }, [])

  return count
}
