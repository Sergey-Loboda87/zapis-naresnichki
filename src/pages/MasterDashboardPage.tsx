import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  clearMasterToken,
  getErrorMessage,
  isUnauthorized,
} from '@/api/client'
import { fetchMasterRequests } from '@/api/requests'
import { Button } from '@/components/ui/button'
import { formatDate, formatDateTime } from '@/lib/date'
import { formatPrice } from '@/lib/format'
import {
  requestStatusBadgeClass,
  requestStatusLabels,
} from '@/lib/requestStatus'
import type { MasterRequest } from '@/types/request'

export function MasterDashboardPage() {
  const navigate = useNavigate()
  const [requests, setRequests] = useState<MasterRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      setRequests(await fetchMasterRequests())
    } catch (reason) {
      if (isUnauthorized(reason)) {
        clearMasterToken()
        navigate('/master/login', { replace: true })
        return
      }
      setError(getErrorMessage(reason))
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    void load()
  }, [load])

  function logout() {
    clearMasterToken()
    navigate('/master/login', { replace: true })
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Панель мастера
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Заявки
          </h1>
          <p className="text-muted-foreground">
            Новые обращения клиентов и их статусы.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => void load()}
            disabled={loading}
          >
            Обновить
          </Button>
          <Button variant="ghost" onClick={logout}>
            Выйти
          </Button>
        </div>
      </header>

      <Link
        to="/master/schedule"
        className="inline-block text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        Календарь занятости →
      </Link>

      {loading && (
        <p className="text-sm text-muted-foreground">Загружаем заявки…</p>
      )}

      {error && (
        <div className="space-y-3 rounded-2xl border border-dashed bg-card p-6">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="outline" onClick={() => void load()}>
            Повторить
          </Button>
        </div>
      )}

      {!loading && !error && requests.length === 0 && (
        <p className="text-sm text-muted-foreground">Пока нет заявок.</p>
      )}

      <div className="space-y-4">
        {requests.map((request) => (
          <article
            key={request.id}
            className="space-y-3 rounded-2xl border bg-card p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium">{request.clientName}</p>
                <p className="text-sm text-muted-foreground">
                  {request.service.title} ·{' '}
                  {formatPrice(request.service.price)}
                </p>
              </div>
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${requestStatusBadgeClass[request.status]}`}
              >
                {requestStatusLabels[request.status]}
              </span>
            </div>

            <dl className="grid gap-1 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Желаемая дата</dt>
                <dd>{formatDate(request.desiredDate)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Контакт</dt>
                <dd>{request.contact}</dd>
              </div>
            </dl>

            {request.comment && (
              <p className="rounded-lg bg-secondary/50 p-3 text-sm">
                {request.comment}
              </p>
            )}

            <p className="text-xs text-muted-foreground">
              Создана {formatDateTime(request.createdAt)}
            </p>
          </article>
        ))}
      </div>
    </section>
  )
}
