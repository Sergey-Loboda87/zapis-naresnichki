import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { X } from 'lucide-react'
import {
  clearMasterToken,
  getErrorMessage,
  isUnauthorized,
} from '@/api/client'
import {
  acceptClientTime,
  fetchFreeSlots,
  fetchMasterRequest,
  proposeRequestSlots,
  rescheduleMasterRequest,
  sendMasterMessage,
} from '@/api/schedule'
import { Button } from '@/components/ui/button'
import { DeleteRequestButton } from '@/features/requests/DeleteRequestButton'
import { RequestChat } from '@/features/requests/RequestChat'
import {
  formatDate,
  formatDateTime,
  formatSlotDate,
  isoDateOnly,
  todayIso,
} from '@/lib/date'
import { formatDuration, formatPrice, formatTimeRange } from '@/lib/format'
import {
  requestStatusBadgeClass,
  requestStatusLabels,
} from '@/lib/requestStatus'
import { addMinutesToTime } from '@/lib/slots'
import { cn } from '@/lib/utils'
import type { MasterRequestDetail, RequestMessage } from '@/types/request'
import type { DayAvailability } from '@/types/schedule'

const inputClass =
  'h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

interface SelectedSlot {
  date: string
  startTime: string
  endTime: string
}

export function MasterRequestPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [request, setRequest] = useState<MasterRequestDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedDate, setSelectedDate] = useState(todayIso())
  const [availability, setAvailability] = useState<DayAvailability | null>(
    null,
  )
  const [availabilityLoading, setAvailabilityLoading] = useState(false)
  const [availabilityError, setAvailabilityError] = useState<string | null>(
    null,
  )
  const [availabilityVersion, setAvailabilityVersion] = useState(0)

  const [proposalOpen, setProposalOpen] = useState(false)
  const [selectedSlots, setSelectedSlots] = useState<SelectedSlot[]>([])
  const [customTime, setCustomTime] = useState('10:00')
  const [proposing, setProposing] = useState(false)
  const [proposalError, setProposalError] = useState<string | null>(null)

  const [chatSending, setChatSending] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)
  const [acceptingMessageId, setAcceptingMessageId] = useState<string | null>(
    null,
  )
  const [acceptError, setAcceptError] = useState<string | null>(null)

  const [rescheduleStart, setRescheduleStart] = useState<string | null>(null)
  const [rescheduling, setRescheduling] = useState(false)
  const [rescheduleError, setRescheduleError] = useState<string | null>(null)

  const redirectToLogin = useCallback(() => {
    clearMasterToken()
    navigate('/master/login', { replace: true })
  }, [navigate])

  const loadRequest = useCallback(async () => {
    if (!id) return

    setLoading(true)
    setError(null)

    try {
      const data = await fetchMasterRequest(id)
      setRequest(data)

      const confirmed = data.slots.find(
        (slot) => slot.status === 'CONFIRMED',
      )
      const initialDate = confirmed
        ? isoDateOnly(confirmed.date)
        : isoDateOnly(data.desiredDate)
      const today = todayIso()
      setSelectedDate(initialDate >= today ? initialDate : today)
      setSelectedSlots([])
      setRescheduleStart(null)
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        return
      }
      setError(getErrorMessage(reason))
    } finally {
      setLoading(false)
    }
  }, [id, redirectToLogin])

  useEffect(() => {
    void loadRequest()
  }, [loadRequest])

  useEffect(() => {
    if (!proposalOpen) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !proposing) {
        setProposalOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [proposalOpen, proposing])

  const requestId = request?.id

  useEffect(() => {
    if (!requestId || !selectedDate) return

    let cancelled = false
    setAvailabilityLoading(true)
    setAvailabilityError(null)

    fetchFreeSlots(requestId, selectedDate)
      .then((data) => {
        if (!cancelled) {
          setAvailability(data)
          setAvailabilityLoading(false)
        }
      })
      .catch((reason) => {
        if (cancelled) return

        if (isUnauthorized(reason)) {
          redirectToLogin()
          return
        }

        setAvailabilityError(getErrorMessage(reason))
        setAvailabilityLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [requestId, selectedDate, availabilityVersion, redirectToLogin])

  function isSelected(date: string, startTime: string) {
    return selectedSlots.some(
      (slot) => slot.date === date && slot.startTime === startTime,
    )
  }

  function toggleSlot(slot: { startTime: string; endTime: string }) {
    setProposalError(null)

    setSelectedSlots((slots) => {
      const exists = slots.some(
        (item) =>
          item.date === selectedDate && item.startTime === slot.startTime,
      )

      if (exists) {
        return slots.filter(
          (item) =>
            !(
              item.date === selectedDate &&
              item.startTime === slot.startTime
            ),
        )
      }

      if (slots.length >= 4) return slots

      return [
        ...slots,
        { date: selectedDate, startTime: slot.startTime, endTime: slot.endTime },
      ]
    })
  }

  function removeSlot(date: string, startTime: string) {
    setSelectedSlots((slots) =>
      slots.filter(
        (slot) => !(slot.date === date && slot.startTime === startTime),
      ),
    )
  }

  function addCustomSlot() {
    if (!request) return

    if (selectedSlots.length >= 4) {
      setProposalError('Можно предложить не больше 4 вариантов')
      return
    }

    if (selectedSlots.some(
      (slot) => slot.date === selectedDate && slot.startTime === customTime,
    )) {
      setProposalError('Это время уже добавлено')
      return
    }

    const endTime = addMinutesToTime(
      customTime,
      request.service.durationMin,
    )

    if (endTime >= '24:00' || endTime <= customTime) {
      setProposalError('Услуга не помещается в этот день')
      return
    }

    setSelectedSlots((slots) => [
      ...slots,
      { date: selectedDate, startTime: customTime, endTime },
    ])
    setProposalError(null)
  }

  function openProposalModal() {
    setProposalError(null)
    setSelectedSlots([])
    setProposalOpen(true)
  }

  async function handlePropose() {
    if (!request || selectedSlots.length < 1) return

    setProposing(true)
    setProposalError(null)

    try {
      const updated = await proposeRequestSlots(
        request.id,
        selectedSlots.map((slot) => ({
          date: slot.date,
          startTime: slot.startTime,
        })),
      )
      setRequest(updated)
      setSelectedSlots([])
      setProposalOpen(false)
      setAvailabilityVersion((version) => version + 1)
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        return
      }
      setProposalError(getErrorMessage(reason))
      setAvailabilityVersion((version) => version + 1)
    } finally {
      setProposing(false)
    }
  }

  async function handleSendMessage(text: string) {
    if (!request) throw new Error('Заявка не найдена')

    setChatSending(true)
    setChatError(null)

    try {
      setRequest(await sendMasterMessage(request.id, text))
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        throw reason
      }
      setChatError(getErrorMessage(reason))
      throw reason
    } finally {
      setChatSending(false)
    }
  }

  async function handleAcceptProposal(message: RequestMessage) {
    if (!request) return

    setAcceptingMessageId(message.id)
    setAcceptError(null)

    try {
      const updated = await acceptClientTime(request.id, message.id)
      setRequest(updated)

      const confirmed = updated.slots.find(
        (slot) => slot.status === 'CONFIRMED',
      )
      if (confirmed) {
        const confirmedDate = isoDateOnly(confirmed.date)
        setSelectedDate(
          confirmedDate >= todayIso() ? confirmedDate : todayIso(),
        )
      }

      setAvailabilityVersion((version) => version + 1)
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        return
      }
      setAcceptError(getErrorMessage(reason))
    } finally {
      setAcceptingMessageId(null)
    }
  }

  async function handleReschedule() {
    if (!request || !rescheduleStart) return

    setRescheduling(true)
    setRescheduleError(null)

    try {
      const updated = await rescheduleMasterRequest(request.id, {
        date: selectedDate,
        startTime: rescheduleStart,
      })
      setRequest(updated)
      setRescheduleStart(null)
      setAvailabilityVersion((version) => version + 1)
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        return
      }
      setRescheduleError(getErrorMessage(reason))
      setAvailabilityVersion((version) => version + 1)
    } finally {
      setRescheduling(false)
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Загружаем заявку…</p>
  }

  if (error || !request) {
    return (
      <section className="space-y-4">
        <h1 className="text-4xl font-semibold tracking-tight">
          Заявка не найдена
        </h1>
        <p className="text-muted-foreground">
          {error ?? 'Проверьте ссылку или вернитесь к списку.'}
        </p>
        <Button asChild variant="outline">
          <Link to="/master">К заявкам</Link>
        </Button>
      </section>
    )
  }

  const proposedSlots = request.slots.filter(
    (slot) => slot.status === 'PROPOSED',
  )
  const confirmedSlot = request.slots.find(
    (slot) => slot.status === 'CONFIRMED',
  )
  const canPropose =
    request.status !== 'CONFIRMED' && request.status !== 'CANCELLED'

  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <Link
          to="/master"
          className="inline-block text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          ← К заявкам
        </Link>
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          Обработка заявки
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            {request.clientName}
          </h1>
          <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${requestStatusBadgeClass[request.status]}`}
          >
            {requestStatusLabels[request.status]}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          Создана {formatDateTime(request.createdAt)}
        </p>
      </header>

      <div className="grid gap-3 rounded-2xl border bg-card p-5 text-sm sm:grid-cols-2">
        <div>
          <p className="text-muted-foreground">Услуга</p>
          <p className="font-medium">{request.service.title}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Стоимость и длительность</p>
          <p className="font-medium">
            {formatPrice(request.service.price)} ·{' '}
            {formatDuration(request.service.durationMin)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Желаемая дата</p>
          <p>
            {formatDate(request.desiredDate)}
            {request.desiredTime ? `, ${request.desiredTime}` : ''}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Контакт</p>
          <p>{request.contact}</p>
        </div>
        {request.comment && (
          <div className="sm:col-span-2">
            <p className="text-muted-foreground">Комментарий</p>
            <p className="rounded-lg bg-secondary/50 p-3">
              {request.comment}
            </p>
          </div>
        )}
      </div>

      {confirmedSlot && (
        <div className="space-y-1 rounded-2xl border border-primary/30 bg-primary/5 p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Запись подтверждена
          </p>
          <p className="text-lg font-medium">
            {formatDate(confirmedSlot.date)} ·{' '}
            {formatTimeRange(confirmedSlot.startTime, confirmedSlot.endTime)}
          </p>
        </div>
      )}

      {request.status === 'CONFIRMED' && confirmedSlot && (
        <div className="space-y-4 rounded-2xl border bg-card p-5">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Перенести запись</h2>
            <p className="text-sm text-muted-foreground">
              Выберите свободный слот или укажите точное время. Текущая
              запись заменится атомарно, клиент получит уведомление.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <label className="block w-44 space-y-1.5 text-sm font-medium">
              <span>Новый день</span>
              <input
                type="date"
                value={selectedDate}
                min={todayIso()}
                onChange={(event) => {
                  setSelectedDate(event.target.value)
                  setRescheduleStart(null)
                  setRescheduleError(null)
                }}
                className={inputClass}
              />
            </label>

            <label className="block w-36 space-y-1.5 text-sm font-medium">
              <span>Точное время</span>
              <input
                type="time"
                value={rescheduleStart ?? ''}
                onChange={(event) => {
                  setRescheduleStart(event.target.value || null)
                  setRescheduleError(null)
                }}
                className={inputClass}
              />
            </label>

            {rescheduleStart && (
              <p className="pb-2 text-xs text-muted-foreground">
                Окончание:{' '}
                {formatTimeRange(
                  rescheduleStart,
                  addMinutesToTime(
                    rescheduleStart,
                    request.service.durationMin,
                  ),
                )}
              </p>
            )}
          </div>

          {availabilityLoading && (
            <p className="text-sm text-muted-foreground">
              Подбираем свободное время…
            </p>
          )}

          {availabilityError && (
            <div className="space-y-2">
              <p className="text-sm text-destructive">{availabilityError}</p>
              <Button
                variant="outline"
                onClick={() => setAvailabilityVersion((version) => version + 1)}
              >
                Повторить
              </Button>
            </div>
          )}

          {availability && !availabilityLoading && (
            <div className="space-y-3">
              <div className="rounded-lg bg-secondary/40 px-3 py-2 text-sm">
                {availability.schedule.isClosed ? (
                  <span className="text-muted-foreground">
                    День отмечен как выходной.
                  </span>
                ) : (
                  <span>
                    Рабочий день:{' '}
                    {formatTimeRange(
                      availability.schedule.startTime,
                      availability.schedule.endTime,
                    )}
                  </span>
                )}
              </div>

              {availability.slots.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  На этот день нет свободного времени нужной длительности.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {availability.slots.map((slot) => {
                    const selected = rescheduleStart === slot.startTime

                    return (
                      <button
                        key={slot.startTime}
                        type="button"
                        onClick={() =>
                          setRescheduleStart(selected ? null : slot.startTime)
                        }
                        className={cn(
                          'h-9 rounded-lg border px-2 text-sm transition-colors',
                          selected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'bg-background hover:bg-accent/60',
                        )}
                      >
                        {formatTimeRange(slot.startTime, slot.endTime)}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {rescheduleError && (
            <p className="text-sm text-destructive">{rescheduleError}</p>
          )}

          <Button
            onClick={() => void handleReschedule()}
            disabled={!rescheduleStart || rescheduling}
          >
            {rescheduling ? 'Переносим…' : 'Перенести на выбранное время'}
          </Button>
        </div>
      )}

      {proposedSlots.length > 0 && (
        <div className="space-y-3 rounded-2xl border bg-card p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">Предложенные слоты</h2>
            <span className="text-xs text-muted-foreground">
              Ожидают подтверждения клиента
            </span>
          </div>
          <ul className="space-y-2">
            {proposedSlots.map((slot) => (
              <li
                key={slot.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-primary/5 px-3 py-2 text-sm"
              >
                <span>{formatSlotDate(slot.date)}</span>
                <span className="font-medium">
                  {formatTimeRange(slot.startTime, slot.endTime)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <RequestChat
        messages={request.messages}
        viewer="MASTER"
        onSend={handleSendMessage}
        sending={chatSending}
        error={chatError}
        disabled={request.status === 'CANCELLED'}
        onAcceptProposal={
          request.status === 'CONFIRMED' ? handleAcceptProposal : undefined
        }
        onProposeNewTime={canPropose ? openProposalModal : undefined}
        acceptingMessageId={acceptingMessageId}
        acceptError={acceptError}
      />

      {canPropose && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-5">
          <div className="space-y-1">
            <p className="font-medium">
              {proposedSlots.length > 0
                ? 'Нужны другие варианты?'
                : 'Предложить время клиенту'}
            </p>
            <p className="text-sm text-muted-foreground">
              Выберите 1–4 свободных варианта — клиент подтвердит удобный.
              {proposedSlots.length > 0
                ? ' Новое предложение заменит текущее.'
                : ''}
            </p>
          </div>
          <Button type="button" onClick={openProposalModal}>
            {proposedSlots.length > 0
              ? 'Предложить другие слоты'
              : 'Предложить слоты'}
          </Button>
        </div>
      )}

      {proposalOpen && canPropose && (
        <div
          className="dialog-overlay fixed inset-0 z-50 flex items-center justify-center bg-foreground/45 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="proposal-dialog-title"
          onClick={() => {
            if (!proposing) setProposalOpen(false)
          }}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="dialog-panel relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-primary/20 bg-card shadow-2xl ring-1 ring-black/5"
          >
            <div className="relative space-y-1 border-b border-border/70 bg-gradient-to-br from-primary/15 via-accent/40 to-transparent px-6 pb-5 pt-6">
              <button
                type="button"
                aria-label="Закрыть"
                disabled={proposing}
                onClick={() => setProposalOpen(false)}
                className="absolute right-4 top-4 inline-flex size-8 items-center justify-center rounded-full border border-border/80 bg-background/80 text-muted-foreground transition hover:bg-accent hover:text-foreground disabled:opacity-50"
              >
                <X className="size-4" />
              </button>
              <p className="text-xs font-medium uppercase tracking-[0.25em] text-primary">
                FOX_LASHES
              </p>
              <h2
                id="proposal-dialog-title"
                className="pr-10 text-3xl font-semibold leading-tight tracking-tight"
              >
                {proposedSlots.length > 0
                  ? 'Предложить другие слоты'
                  : 'Предложить слоты'}
              </h2>
              <p className="text-sm text-muted-foreground">
                Выберите 1–4 свободных варианта на любые дни. Можно взять
                быстрый старт или указать точное время, когда мастер сможет
                принять клиента.
                {proposedSlots.length > 0
                  ? ' Новое предложение заменит текущее.'
                  : ''}
              </p>
            </div>

            <div className="space-y-4 overflow-y-auto px-6 py-5">
              <label className="block max-w-xs space-y-1.5 text-sm font-medium">
                <span>День</span>
                <input
                  type="date"
                  value={selectedDate}
                  min={todayIso()}
                  onChange={(event) => {
                    setSelectedDate(event.target.value)
                    setProposalError(null)
                  }}
                  className={inputClass}
                />
              </label>

              <div className="flex flex-wrap items-end gap-3 rounded-xl border border-dashed p-3">
                <label className="block w-36 space-y-1.5 text-sm font-medium">
                  <span>Точное время</span>
                  <input
                    type="time"
                    value={customTime}
                    onChange={(event) => {
                      setCustomTime(event.target.value)
                      setProposalError(null)
                    }}
                    className={inputClass}
                  />
                </label>
                <Button
                  type="button"
                  variant="outline"
                  onClick={addCustomSlot}
                  disabled={selectedSlots.length >= 4}
                >
                  Добавить время
                </Button>
                <p className="pb-2 text-xs text-muted-foreground">
                  Окончание:{' '}
                  {formatTimeRange(
                    customTime,
                    addMinutesToTime(customTime, request.service.durationMin),
                  )}
                </p>
              </div>

              {availabilityLoading && (
                <p className="text-sm text-muted-foreground">
                  Подбираем свободное время…
                </p>
              )}

              {availabilityError && (
                <div className="space-y-2">
                  <p className="text-sm text-destructive">
                    {availabilityError}
                  </p>
                  <Button
                    variant="outline"
                    onClick={() =>
                      setAvailabilityVersion((version) => version + 1)
                    }
                  >
                    Повторить
                  </Button>
                </div>
              )}

              {availability && !availabilityLoading && (
                <div className="space-y-3">
                  <div className="rounded-lg bg-secondary/40 px-3 py-2 text-sm">
                    {availability.schedule.isClosed ? (
                      <span className="text-muted-foreground">
                        День отмечен как выходной.
                      </span>
                    ) : (
                      <>
                        <span>
                          Рабочий день:{' '}
                          {formatTimeRange(
                            availability.schedule.startTime,
                            availability.schedule.endTime,
                          )}
                        </span>
                        {availability.schedule.breakStart &&
                          availability.schedule.breakEnd && (
                            <span className="text-muted-foreground">
                              {' '}
                              · перерыв{' '}
                              {formatTimeRange(
                                availability.schedule.breakStart,
                                availability.schedule.breakEnd,
                              )}
                            </span>
                          )}
                      </>
                    )}
                  </div>

                  {availability.busy.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      Занято вручную:{' '}
                      {availability.busy
                        .map((block) =>
                          `${formatTimeRange(block.startTime, block.endTime)}${block.reason ? ` (${block.reason})` : ''}`,
                        )
                        .join(', ')}
                    </p>
                  )}

                  {availability.confirmed.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      Подтверждённые записи:{' '}
                      {availability.confirmed
                        .map(
                          (slot) =>
                            `${formatTimeRange(slot.startTime, slot.endTime)} (${slot.clientName})`,
                        )
                        .join(', ')}
                    </p>
                  )}

                  {availability.slots.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      На этот день нет свободного времени нужной
                      длительности. Выберите другой день.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {availability.slots.map((slot) => {
                        const selected = isSelected(
                          selectedDate,
                          slot.startTime,
                        )

                        return (
                          <button
                            key={slot.startTime}
                            type="button"
                            onClick={() => toggleSlot(slot)}
                            disabled={!selected && selectedSlots.length >= 4}
                            className={cn(
                              'h-9 rounded-lg border px-2 text-sm transition-colors disabled:opacity-40',
                              selected
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'bg-background hover:bg-accent/60',
                            )}
                          >
                            {formatTimeRange(slot.startTime, slot.endTime)}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {selectedSlots.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">
                    Выбрано {selectedSlots.length} из 4
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedSlots.map((slot) => (
                      <button
                        key={`${slot.date}T${slot.startTime}`}
                        type="button"
                        onClick={() => removeSlot(slot.date, slot.startTime)}
                        className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1.5 text-xs text-primary transition-colors hover:bg-primary/20"
                      >
                        {formatSlotDate(slot.date)},{' '}
                        {formatTimeRange(slot.startTime, slot.endTime)} ×
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {proposalError && (
                <p className="rounded-xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
                  {proposalError}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-border/70 px-6 py-4">
              <Button
                type="button"
                onClick={() => void handlePropose()}
                disabled={selectedSlots.length < 1 || proposing}
                className="h-10 rounded-full px-6"
              >
                {proposing ? 'Отправляем…' : 'Предложить слоты'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={proposing}
                onClick={() => setProposalOpen(false)}
                className="h-10 rounded-full px-5"
              >
                Отмена
              </Button>
              <p className="basis-full text-xs text-muted-foreground sm:basis-auto">
                Клиент увидит варианты в «Моих заявках» и подтвердит один из
                них.
              </p>
            </div>
          </div>
        </div>
      )}

      {request.status === 'CANCELLED' && (
        <p className="rounded-2xl border border-dashed bg-card p-5 text-sm text-muted-foreground">
          Заявка отменена — предложение слотов недоступно.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed bg-card p-5">
        <div className="space-y-1">
          <p className="font-medium">Удаление заявки</p>
          <p className="text-sm text-muted-foreground">
            Заявка, предложенные слоты и переписка будут удалены без
            возможности восстановления.
          </p>
        </div>
        <DeleteRequestButton
          requestId={request.id}
          size="default"
          onDeleted={() => navigate('/master', { replace: true })}
        />
      </div>
    </section>
  )
}
