import { useEffect, useState } from 'react'
import { getErrorMessage } from '@/api/client'
import { fetchService, fetchServices } from '@/api/services'
import type { Service } from '@/types/service'

export function useServices() {
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false

    setLoading(true)
    setError(null)

    fetchServices()
      .then((data) => {
        if (!cancelled) {
          setServices(data)
          setLoading(false)
        }
      })
      .catch((reason) => {
        if (!cancelled) {
          setError(getErrorMessage(reason))
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [version])

  return {
    services,
    loading,
    error,
    reload: () => setVersion((value) => value + 1),
  }
}

export function useService(slug: string | undefined) {
  const [service, setService] = useState<Service | null>(null)
  const [loading, setLoading] = useState(Boolean(slug))
  const [error, setError] = useState<string | null>(
    slug ? null : 'Услуга не найдена',
  )

  useEffect(() => {
    if (!slug) return

    let cancelled = false

    setService(null)
    setError(null)
    setLoading(true)

    fetchService(slug)
      .then((data) => {
        if (!cancelled) {
          setService(data)
          setLoading(false)
        }
      })
      .catch((reason) => {
        if (!cancelled) {
          setError(getErrorMessage(reason))
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [slug])

  return { service, loading, error }
}
