import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage } from '@/api/client'
import { fetchRequestByToken } from '@/api/requests'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/date'
import {
  requestStatusBadgeClass,
  requestStatusLabels,
} from '@/lib/requestStatus'
import type { RequestSummary } from '@/types/request'

export function RequestSentPage() {
  const { token } = useParams<{ token?: string }>()
  const [request, setRequest] = useState<RequestSummary | null>(null)
  const [loading, setLoading] = useState(Boolean(token))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return

    let cancelled = false

    fetchRequestByToken(token)
      .then((data) => {
        if (!cancelled) {
          setRequest(data)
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
  }, [token])

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          Заявка
        </p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Заявка отправлена
        </h1>
        <p className="text-muted-foreground">
          Мастер увидит заявку и предложит 2–3 свободных слота. Уведомление
          появится в приложении.
        </p>
      </div>

      {loading && (
        <p className="text-sm text-muted-foreground">Загружаем заявку…</p>
      )}

      {error && (
        <p className="rounded-2xl border border-dashed bg-card p-6 text-sm text-destructive">
          {error}
        </p>
      )}

      {request && (
        <div className="space-y-3 rounded-2xl border bg-card p-6">
          <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${requestStatusBadgeClass[request.status]}`}
          >
            {requestStatusLabels[request.status]}
          </span>
          <p className="text-lg font-medium">{request.service.title}</p>
          <p className="text-sm text-muted-foreground">
            Желаемая дата: {formatDate(request.desiredDate)}
          </p>
          {request.comment && (
            <p className="text-sm text-muted-foreground">
              Комментарий: {request.comment}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <Link to="/requests">Мои заявки</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link to="/">Вернуться в каталог</Link>
        </Button>
      </div>
    </section>
  )
}
