import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage } from '@/api/client'
import {
  confirmRequestSlot,
  fetchRequestByToken,
} from '@/api/requests'
import { Button } from '@/components/ui/button'
import { RequestPushCard } from '@/features/push/RequestPushCard'
import { formatDate } from '@/lib/date'
import { formatTimeRange } from '@/lib/format'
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
  const [confirmingSlotId, setConfirmingSlotId] = useState<string | null>(
    null,
  )
  const [confirmError, setConfirmError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      setRequest(await fetchRequestByToken(token))
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  async function handleConfirm(slotId: string) {
    if (!token) return

    setConfirmingSlotId(slotId)
    setConfirmError(null)

    try {
      setRequest(await confirmRequestSlot(token, slotId))
    } catch (reason) {
      setConfirmError(getErrorMessage(reason))
      void load()
    } finally {
      setConfirmingSlotId(null)
    }
  }

  const proposedSlots =
    request?.slots.filter((slot) => slot.status === 'PROPOSED') ?? []
  const confirmedSlot = request?.slots.find(
    (slot) => slot.status === 'CONFIRMED',
  )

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
          Мастер увидит заявку и предложит свободные слоты. Уведомление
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

      {confirmedSlot && (
        <div className="space-y-1 rounded-2xl border border-primary/30 bg-primary/5 p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Запись подтверждена
          </p>
          <p className="text-lg font-medium">
            {formatDate(confirmedSlot.date)}
          </p>
          <p className="text-muted-foreground">
            {formatTimeRange(confirmedSlot.startTime, confirmedSlot.endTime)}
          </p>
        </div>
      )}

      {request?.status === 'SLOTS_PROPOSED' && proposedSlots.length > 0 && (
        <div className="space-y-4 rounded-2xl border bg-card p-6">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Мастер предложил время</h2>
            <p className="text-sm text-muted-foreground">
              Выберите удобный вариант — запись подтвердится автоматически.
            </p>
          </div>

          <ul className="space-y-2">
            {proposedSlots.map((slot) => (
              <li
                key={slot.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"
              >
                <div>
                  <p className="font-medium">{formatDate(slot.date)}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatTimeRange(slot.startTime, slot.endTime)}
                  </p>
                </div>
                <Button
                  size="sm"
                  disabled={confirmingSlotId !== null}
                  onClick={() => void handleConfirm(slot.id)}
                >
                  {confirmingSlotId === slot.id
                    ? 'Подтверждаем…'
                    : 'Подтвердить'}
                </Button>
              </li>
            ))}
          </ul>

          {confirmError && (
            <p className="text-sm text-destructive">{confirmError}</p>
          )}
        </div>
      )}

      {token &&
        request &&
        request.status !== 'CONFIRMED' &&
        request.status !== 'CANCELLED' && <RequestPushCard token={token} />}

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
