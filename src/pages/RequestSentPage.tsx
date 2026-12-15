import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CalendarDays, Clock, X } from 'lucide-react'
import { getErrorMessage } from '@/api/client'
import {
  cancelRequest,
  confirmRequestSlot,
  fetchRequestByToken,
  sendClientMessage,
} from '@/api/requests'
import { Button } from '@/components/ui/button'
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

  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)

  const [rescheduleOpen, setRescheduleOpen] = useState(false)
  const [rescheduleDate, setRescheduleDate] = useState(todayIso())
  const [rescheduleTime, setRescheduleTime] = useState(
    STANDARD_SLOT_STARTS[0],
  )
  const [rescheduleText, setRescheduleText] = useState('')
  const [rescheduling, setRescheduling] = useState(false)
  const [rescheduleError, setRescheduleError] = useState<string | null>(null)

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

  useEffect(() => {
    if (!counterSlot) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !counterSending) {
        setCounterSlot(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [counterSlot, counterSending])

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

  function openReschedule(slot: RequestSlot) {
    const slotDate = isoDateOnly(slot.date)

    setRescheduleOpen(true)
    setRescheduleDate(slotDate >= todayIso() ? slotDate : todayIso())
    setRescheduleTime(
      STANDARD_SLOT_STARTS.includes(slot.startTime)
        ? slot.startTime
        : STANDARD_SLOT_STARTS[0],
    )
    setRescheduleText('')
    setRescheduleError(null)
  }

  async function handleCancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!token) return

    setCancelling(true)
    setCancelError(null)

    try {
      const updated = await cancelRequest(
        token,
        cancelReason.trim() || undefined,
      )
      setRequest(updated)
      setCancelOpen(false)
      setCancelReason('')
    } catch (reason) {
      setCancelError(getErrorMessage(reason))
      void load()
    } finally {
      setCancelling(false)
    }
  }

  async function handleReschedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!token) return

    setRescheduling(true)
    setRescheduleError(null)

    try {
      const reason = rescheduleText.trim()
      const updated = await sendClientMessage(token, {
        text: reason
          ? `Прошу перенести запись. ${reason}`
          : 'Прошу перенести запись',
        proposedDate: rescheduleDate,
        proposedStartTime: rescheduleTime,
      })

      setRequest(updated)
      setRescheduleOpen(false)
      setRescheduleText('')
    } catch (reason) {
      setRescheduleError(getErrorMessage(reason))
      void load()
    } finally {
      setRescheduling(false)
    }
  }

  const proposedSlots =
    request?.slots.filter((slot) => slot.status === 'PROPOSED') ?? []
  const confirmedSlot = request?.slots.find(
    (slot) => slot.status === 'CONFIRMED',
  )
  const pendingReschedule =
    request?.status === 'CONFIRMED' && confirmedSlot
      ? request.messages
          .filter(
            (message) =>
              message.author === 'CLIENT' &&
              message.proposedDate &&
              message.proposedStartTime &&
              !message.acceptedAt &&
              new Date(message.createdAt) > new Date(confirmedSlot.createdAt),
          )
          .at(-1)
      : undefined

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          Заявка
        </p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          {request?.status === 'CANCELLED'
            ? 'Заявка отменена'
            : 'Заявка отправлена'}
        </h1>
        <p className="text-muted-foreground">
          {request?.status === 'CANCELLED'
            ? 'Запись закрыта. Если нужно, создайте новую заявку в каталоге.'
            : 'Мастер предложит свободные слоты или ответит в переписке. Уведомление появится в приложении.'}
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

      {confirmedSlot && request?.status === 'CONFIRMED' && (
        <div className="space-y-4 rounded-2xl border bg-card p-6">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Перенос записи</h2>
            <p className="text-sm text-muted-foreground">
              Выберите новое время — мастер подтвердит перенос, и текущая
              запись сохранится до этого момента.
            </p>
          </div>

          {pendingReschedule && (
            <p className="rounded-xl bg-accent/40 p-3 text-sm">
              Запрос на перенос отправлен:{' '}
              {formatDate(pendingReschedule.proposedDate as string)},{' '}
              {formatTimeRange(
                pendingReschedule.proposedStartTime as string,
                pendingReschedule.proposedEndTime as string,
              )}. Ждём подтверждения мастера.
            </p>
          )}

          {rescheduleOpen ? (
            <form onSubmit={handleReschedule} className="space-y-4">
              <label className="space-y-1.5 text-sm font-medium">
                <span>Комментарий (необязательно)</span>
                <textarea
                  value={rescheduleText}
                  onChange={(event) => setRescheduleText(event.target.value)}
                  rows={2}
                  maxLength={1000}
                  placeholder="Например: планы изменились, удобнее на день позже"
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm font-medium">
                  <span>Новая дата</span>
                  <input
                    type="date"
                    value={rescheduleDate}
                    min={todayIso()}
                    onChange={(event) =>
                      setRescheduleDate(event.target.value)
                    }
                    className={inputClass}
                  />
                </label>

                <label className="space-y-1.5 text-sm font-medium">
                  <span>Новое время</span>
                  <select
                    value={rescheduleTime}
                    onChange={(event) =>
                      setRescheduleTime(event.target.value)
                    }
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

              {rescheduleError && (
                <p className="text-sm text-destructive">{rescheduleError}</p>
              )}

              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={rescheduling}>
                  {rescheduling ? 'Отправляем…' : 'Отправить запрос'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setRescheduleOpen(false)}
                >
                  Отмена
                </Button>
              </div>
            </form>
          ) : (
            <Button
              variant="outline"
              onClick={() => openReschedule(confirmedSlot)}
            >
              {pendingReschedule
                ? 'Предложить другое время'
                : 'Перенести запись'}
            </Button>
          )}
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
                        type="button"
                        size="sm"
                        variant="outline"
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
        <div
          className="dialog-overlay fixed inset-0 z-50 flex items-center justify-center bg-foreground/45 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="counter-offer-title"
          onClick={() => {
            if (!counterSending) setCounterSlot(null)
          }}
        >
          <form
            onSubmit={handleCounterOffer}
            onClick={(event) => event.stopPropagation()}
            className="dialog-panel relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-primary/20 bg-card shadow-2xl ring-1 ring-black/5"
          >
            <div className="relative space-y-4 border-b border-border/70 bg-gradient-to-br from-primary/15 via-accent/40 to-transparent px-6 pb-5 pt-6">
              <button
                type="button"
                aria-label="Закрыть"
                disabled={counterSending}
                onClick={() => setCounterSlot(null)}
                className="absolute right-4 top-4 inline-flex size-8 items-center justify-center rounded-full border border-border/80 bg-background/80 text-muted-foreground transition hover:bg-accent hover:text-foreground disabled:opacity-50"
              >
                <X className="size-4" />
              </button>

              <div className="space-y-1 pr-10">
                <p className="text-xs font-medium uppercase tracking-[0.25em] text-primary">
                  FOX_LASHES
                </p>
                <h2
                  id="counter-offer-title"
                  className="text-3xl font-semibold leading-tight tracking-tight"
                >
                  Предложить своё время
                </h2>
                <p className="text-sm text-muted-foreground">
                  Напишите, что не подходит, и выберите удобный вариант.
                </p>
              </div>

              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-primary/25 bg-background/75 px-3.5 py-1.5 text-sm shadow-sm">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <CalendarDays className="size-4 text-primary" />
                  {formatDate(counterSlot.date)}
                </span>
                <span className="text-muted-foreground">·</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <Clock className="size-4 text-primary" />
                  {formatTimeRange(
                    counterSlot.startTime,
                    counterSlot.endTime,
                  )}
                </span>
              </div>
            </div>

            <div className="space-y-5 px-6 py-5">
              <label className="block space-y-2 text-sm font-medium">
                <span>Почему не подходит</span>
                <textarea
                  value={counterText}
                  onChange={(event) => setCounterText(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  autoFocus
                  placeholder="Например: в это время работаю, удобнее после 17:00"
                  className="w-full resize-none rounded-2xl border bg-background px-4 py-3 text-sm leading-relaxed outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-2 text-sm font-medium">
                  <span>Дата</span>
                  <input
                    type="date"
                    value={counterDate}
                    min={todayIso()}
                    onChange={(event) => setCounterDate(event.target.value)}
                    className="h-11 w-full rounded-2xl border bg-background px-4 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
                  />
                </label>

                <label className="block space-y-2 text-sm font-medium">
                  <span>Время</span>
                  <select
                    value={counterTime}
                    onChange={(event) => setCounterTime(event.target.value)}
                    className="h-11 w-full rounded-2xl border bg-background px-4 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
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
                <p className="rounded-xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
                  {counterError}
                </p>
              )}

              <div className="flex flex-wrap gap-2 border-t border-border/70 pt-4">
                <Button
                  type="submit"
                  disabled={counterSending}
                  className="h-10 rounded-full px-6"
                >
                  {counterSending ? 'Отправляем…' : 'Отправить мастеру'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={counterSending}
                  onClick={() => setCounterSlot(null)}
                  className="h-10 rounded-full px-5"
                >
                  Отмена
                </Button>
              </div>
            </div>
          </form>
        </div>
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

      {request && request.status !== 'CANCELLED' && (
        <div className="space-y-3 rounded-2xl border border-destructive/25 bg-card p-6">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Отмена заявки</h2>
            <p className="text-sm text-muted-foreground">
              {confirmedSlot
                ? 'Подтверждённая запись освободится, мастер получит уведомление.'
                : 'Мастер получит уведомление, заявка закроется.'}
            </p>
          </div>

          {cancelOpen ? (
            <form onSubmit={handleCancel} className="space-y-4">
              <label className="space-y-1.5 text-sm font-medium">
                <span>Причина (необязательно)</span>
                <textarea
                  value={cancelReason}
                  onChange={(event) => setCancelReason(event.target.value)}
                  rows={2}
                  maxLength={500}
                  placeholder="Например: изменились планы"
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                />
              </label>

              {cancelError && (
                <p className="text-sm text-destructive">{cancelError}</p>
              )}

              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={cancelling}
                >
                  {cancelling ? 'Отменяем…' : 'Подтвердить отмену'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setCancelOpen(false)}
                >
                  Оставить заявку
                </Button>
              </div>
            </form>
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                setCancelOpen(true)
                setCancelError(null)
              }}
            >
              Отменить заявку
            </Button>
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
