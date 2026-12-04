import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { isNotFound } from '@/api/client'
import { fetchRequestByToken } from '@/api/requests'
import { Button } from '@/components/ui/button'
import {
  useOnlineStatus,
  usePendingRequestsCount,
} from '@/features/offline/useOffline'
import { formatDate, formatDateTime, formatSlotDate } from '@/lib/date'
import { formatPrice, formatTimeRange } from '@/lib/format'
import {
  flushPendingRequests,
  PENDING_REQUESTS_EVENT,
} from '@/lib/offlineQueue'
import {
  getRequestTokens,
  removeRequestToken,
} from '@/lib/requestTokens'
import {
  requestStatusBadgeClass,
  requestStatusLabels,
} from '@/lib/requestStatus'
import type { RequestSummary } from '@/types/request'

export function MyRequestsPage() {
  const [requests, setRequests] = useState<RequestSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const pendingCount = usePendingRequestsCount()
  const online = useOnlineStatus()

  const load = useCallback(async () => {
    const tokens = getRequestTokens()

    setLoading(true)
    setError(null)

    if (tokens.length === 0) {
      setRequests([])
      setLoading(false)
      return
    }

    const results = await Promise.allSettled(tokens.map(fetchRequestByToken))
    const loaded: RequestSummary[] = []
    let failed = false

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        loaded.push(result.value)
        return
      }

      if (isNotFound(result.reason)) {
        removeRequestToken(tokens[index])
        return
      }

      failed = true
    })

    loaded.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    setRequests(loaded)
    setError(
      failed
        ? 'Не удалось загрузить часть заявок. Проверьте сеть и обновите страницу.'
        : null,
    )
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const refresh = () => {
      void load()
    }

    window.addEventListener(PENDING_REQUESTS_EVENT, refresh)

    return () => {
      window.removeEventListener(PENDING_REQUESTS_EVENT, refresh)
    }
  }, [load])

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Кабинет клиента
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Мои заявки
          </h1>
          <p className="text-muted-foreground">
            История обращений и текущий статус обработки.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => void load()}
          disabled={loading}
        >
          Обновить
        </Button>
      </header>

      {pendingCount > 0 && (
        <div className="space-y-3 rounded-2xl border border-dashed bg-accent/40 p-5">
          <p className="text-sm">
            Ожидают отправки: {pendingCount}. Заявки уйдут автоматически, когда
            появится сеть.
          </p>
          <Button
            variant="outline"
            disabled={!online}
            onClick={() => void flushPendingRequests()}
          >
            {online ? 'Отправить сейчас' : 'Нет сети'}
          </Button>
        </div>
      )}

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
        <div className="space-y-4 rounded-2xl border border-dashed bg-card p-6">
          <p className="text-sm text-muted-foreground">
            Пока нет заявок. Выберите услугу в каталоге и отправьте первую
            заявку.
          </p>
          <Button asChild variant="outline">
            <Link to="/">Перейти в каталог</Link>
          </Button>
        </div>
      )}

      <div className="space-y-4">
        {requests.map((request) => {
          const confirmedSlot = request.slots.find(
            (slot) => slot.status === 'CONFIRMED',
          )
          const proposedCount = request.slots.filter(
            (slot) => slot.status === 'PROPOSED',
          ).length

          return (
            <article
              key={request.publicToken}
              className="space-y-3 rounded-2xl border bg-card p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{request.service.title}</p>
                  <p className="text-sm text-muted-foreground">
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
                  <dd>
                    {formatDate(request.desiredDate)}
                    {request.desiredTime ? `, ${request.desiredTime}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Имя</dt>
                  <dd>{request.clientName}</dd>
                </div>
              </dl>

              {request.comment && (
                <p className="rounded-lg bg-secondary/50 p-3 text-sm">
                  {request.comment}
                </p>
              )}

              {confirmedSlot ? (
                <p className="rounded-lg bg-primary/5 p-3 text-sm">
                  Запись подтверждена: {formatSlotDate(confirmedSlot.date)},{' '}
                  {formatTimeRange(
                    confirmedSlot.startTime,
                    confirmedSlot.endTime,
                  )}
                </p>
              ) : request.status === 'SLOTS_PROPOSED' &&
                proposedCount > 0 ? (
                <p className="rounded-lg bg-primary/5 p-3 text-sm">
                  Предложено вариантов: {proposedCount} — выберите удобное
                  время.
                </p>
              ) : null}

              {request.messages.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Переписка: {request.messages.length}{' '}
                  {request.messages.length === 1
                    ? 'сообщение'
                    : 'сообщений'}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <p className="text-xs text-muted-foreground">
                  Создана {formatDateTime(request.createdAt)}
                </p>
                <Link
                  to={`/sent/${request.publicToken}`}
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  Подробнее →
                </Link>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
