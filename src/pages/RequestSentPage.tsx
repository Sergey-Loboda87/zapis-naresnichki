import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage } from '@/api/client'
import {
  confirmRequestSlot,
  fetchRequestByToken,
  sendClientMessage,
} from '@/api/requests'
import { Button } from '@/components/ui/button'
import { RequestPushCard } from '@/features/push/RequestPushCard'
import { RequestChat } from '@/features/requests/RequestChat'
import { formatDate, isoDateOnly, todayIso } from '@/lib/date'
import { formatTimeRange } from '@/lib/format'
import {
  requestStatusBadgeClass,
  requestStatusLabels,
} from '@/lib/requestStatus'
import { STANDARD_SLOT_STARTS } from '@/lib/slots'
import type { RequestSlot, RequestSummary } from '@/types/request'

const inputClass =
  'h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

export function RequestSentPage() {
  const { token } = useParams<{ token?: string }>()
  const [request, setRequest] = useState<RequestSummary | null>(null)
  const [loading, setLoading] = useState(Boolean(token))
  const [error, setError] = useState<string | null>(null)
  const [confirmingSlotId, setConfirmingSlotId] = useState<string | null>(
    null,
  )
  const [confirmError, setConfirmError] = useState<string | null>(null)

  const [counterSlot, setCounterSlot] = useState<RequestSlot | null>(null)
  const [counterText, setCounterText] = useState('')
  const [counterDate, setCounterDate] = useState('')
  const [counterTime, setCounterTime] = useState(STANDARD_SLOT_STARTS[0])
  const [counterSending, setCounterSending] = useState(false)
  const [counterError, setCounterError] = useState<string | null>(null)

  const [chatSending, setChatSending] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)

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

  function openCounterOffer(slot: RequestSlot) {
    const desired = request ? isoDateOnly(request.desiredDate) : todayIso()

    setCounterSlot(slot)
    setCounterText('')
    setCounterDate(desired >= todayIso() ? desired : todayIso())
    setCounterTime(
      request?.desiredTime && STANDARD_SLOT_STARTS.includes(request.desiredTime)
        ? request.desiredTime
        : STANDARD_SLOT_STARTS[0],
    )
    setCounterError(null)
  }

  async function handleCounterOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!token || !counterSlot) return

    if (!counterText.trim()) {
      setCounterError('Напишите, почему это время не подходит')
      return
    }

    setCounterSending(true)
    setCounterError(null)

    try {
      const updated = await sendClientMessage(token, {
        text: counterText.trim(),
        proposedDate: counterDate,
        proposedStartTime: counterTime,
      })

      setRequest(updated)
      setCounterSlot(null)
    } catch (reason) {
      setCounterError(getErrorMessage(reason))
      void load()
    } finally {
      setCounterSending(false)
    }
  }

  async function handleSendMessage(text: string) {
    if (!token) throw new Error('Заявка не найдена')

    setChatSending(true)
    setChatError(null)

    try {
      setRequest(await sendClientMessage(token, { text }))
    } catch (reason) {
      setChatError(getErrorMessage(reason))
      throw reason
    } finally {
      setChatSending(false)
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
          Мастер предложит свободные слоты или ответит в переписке.
          Уведомление появится в приложении.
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
            {request.desiredTime ? `, ${request.desiredTime}` : ''}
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

      {request &&
        request.status !== 'CONFIRMED' &&
        request.status !== 'CANCELLED' &&
        proposedSlots.length > 0 && (
          <div className="space-y-4 rounded-2xl border bg-card p-6">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">
                Мастер предложил время
              </h2>
              <p className="text-sm text-muted-foreground">
                Подтвердите удобный вариант или предложите своё время.
              </p>
            </div>

            <ul className="space-y-2">
              {proposedSlots.map((slot) => (
                <li
                  key={slot.id}
                  className="space-y-3 rounded-xl border p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-medium">{formatDate(slot.date)}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatTimeRange(slot.startTime, slot.endTime)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={confirmingSlotId !== null}
                        onClick={() => void handleConfirm(slot.id)}
                      >
                        {confirmingSlotId === slot.id
                          ? 'Подтверждаем…'
                          : 'Подтвердить'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={counterSending}
                        onClick={() => openCounterOffer(slot)}
                      >
                        Не подходит
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {confirmError && (
              <p className="text-sm text-destructive">{confirmError}</p>
            )}
          </div>
        )}

      {counterSlot && (
        <form
          onSubmit={handleCounterOffer}
          className="space-y-4 rounded-2xl border bg-card p-6"
        >
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Предложить своё время</h2>
            <p className="text-sm text-muted-foreground">
              Слот {formatDate(counterSlot.date)},{' '}
              {formatTimeRange(counterSlot.startTime, counterSlot.endTime)} не
              подходит. Напишите причину и выберите удобное время.
            </p>
          </div>

          <label className="space-y-1.5 text-sm font-medium">
            <span>Почему не подходит</span>
            <textarea
              value={counterText}
              onChange={(event) => setCounterText(event.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Например: в это время работаю, удобнее после 17:00"
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium">
              <span>Дата</span>
              <input
                type="date"
                value={counterDate}
                min={todayIso()}
                onChange={(event) => setCounterDate(event.target.value)}
                className={inputClass}
              />
            </label>

            <label className="space-y-1.5 text-sm font-medium">
              <span>Время</span>
              <select
                value={counterTime}
                onChange={(event) => setCounterTime(event.target.value)}
                className={inputClass}
              >
                {STANDARD_SLOT_STARTS.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {counterError && (
            <p className="text-sm text-destructive">{counterError}</p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={counterSending}>
              {counterSending ? 'Отправляем…' : 'Отправить мастеру'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setCounterSlot(null)}
            >
              Отмена
            </Button>
          </div>
        </form>
      )}

      {request && (
        <RequestChat
          messages={request.messages}
          viewer="CLIENT"
          onSend={handleSendMessage}
          sending={chatSending}
          error={chatError}
          disabled={request.status === 'CANCELLED'}
        />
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
