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
  confirmMasterDesiredTime,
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
import { formatDuration, formatPrice } from '@/lib/format'
import {
  requestStatusBadgeClass,
  requestStatusLabels,
} from '@/lib/requestStatus'
import { cn } from '@/lib/utils'
import type { MasterRequestDetail, RequestMessage } from '@/types/request'
import type { DayAvailability } from '@/types/schedule'

const inputClass =
  'h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

interface SelectedSlot {
  date: string
  startTime: string
}

function parseTimeValue(value: string | null) {
  if (!value) return null

  const match = value.match(/([01]?\d|2[0-3]):([0-5]\d)/)
  if (!match) return null

  return `${match[1].padStart(2, '0')}:${match[2]}`
}

export function MasterRequestPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [request, setRequest] = useState<MasterRequestDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedDate, setSelectedDate] = useState(todayIso())

  const [proposalOpen, setProposalOpen] = useState(false)
  const [selectedSlots, setSelectedSlots] = useState<SelectedSlot[]>([])
  const [customTime, setCustomTime] = useState('10:00')
  const [proposing, setProposing] = useState(false)
  const [proposalError, setProposalError] = useState<string | null>(null)
  const [availability, setAvailability] = useState<DayAvailability | null>(
    null,
  )
  const [availabilityLoading, setAvailabilityLoading] = useState(false)
  const [availabilityError, setAvailabilityError] = useState<string | null>(
    null,
  )
  const [availabilityVersion, setAvailabilityVersion] = useState(0)

  const [chatSending, setChatSending] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)
  const [acceptingMessageId, setAcceptingMessageId] = useState<string | null>(
    null,
  )
  const [acceptError, setAcceptError] = useState<string | null>(null)

  const [rescheduleStart, setRescheduleStart] = useState<string | null>(null)
  const [rescheduling, setRescheduling] = useState(false)
  const [rescheduleError, setRescheduleError] = useState<string | null>(null)
  const [confirmingDesired, setConfirmingDesired] = useState(false)
  const [desiredError, setDesiredError] = useState<string | null>(null)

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
    if (!proposalOpen || !request?.id || !selectedDate) return

    let cancelled = false
    setAvailabilityLoading(true)
    setAvailabilityError(null)

    fetchFreeSlots(request.id, selectedDate)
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
  }, [
    proposalOpen,
    request?.id,
    selectedDate,
    availabilityVersion,
    redirectToLogin,
  ])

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

  function removeSlot(date: string, startTime: string) {
    setSelectedSlots((slots) =>
      slots.filter(
        (slot) => !(slot.date === date && slot.startTime === startTime),
      ),
    )
  }

  function toggleFreeSlot(startTime: string) {
    const exists = selectedSlots.some(
      (slot) => slot.date === selectedDate && slot.startTime === startTime,
    )

    if (exists) {
      removeSlot(selectedDate, startTime)
      return
    }

    if (selectedSlots.length >= 4) {
      setProposalError('Можно предложить не больше 4 вариантов')
      return
    }

    setSelectedSlots((slots) => [
      ...slots,
      { date: selectedDate, startTime },
    ])
    setProposalError(null)
  }

  function addCustomSlot() {
    if (selectedSlots.length >= 4) {
      setProposalError('Можно предложить не больше 4 вариантов')
      return
    }

    if (
      selectedSlots.some(
        (slot) => slot.date === selectedDate && slot.startTime === customTime,
      )
    ) {
      setProposalError('Это время уже добавлено')
      return
    }

    setSelectedSlots((slots) => [
      ...slots,
      { date: selectedDate, startTime: customTime },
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
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        return
      }
      setProposalError(getErrorMessage(reason))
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

  async function handleConfirmDesired() {
    if (!request) return

    const startTime = parseTimeValue(request.desiredTime)
    if (!startTime) return

    setConfirmingDesired(true)
    setDesiredError(null)

    try {
      const updated = await confirmMasterDesiredTime(request.id, startTime)
      setRequest(updated)

      const confirmedDate = isoDateOnly(updated.desiredDate)
      setSelectedDate(
        confirmedDate >= todayIso() ? confirmedDate : todayIso(),
      )
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        return
      }
      setDesiredError(getErrorMessage(reason))
    } finally {
      setConfirmingDesired(false)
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
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        return
      }
      setRescheduleError(getErrorMessage(reason))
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
  const pendingClientProposal = [...request.messages]
    .reverse()
    .find(
      (message) =>
        message.author === 'CLIENT' &&
        Boolean(message.proposedDate) &&
        Boolean(message.proposedStartTime) &&
        !message.acceptedAt,
    )
  const desiredStartTime = parseTimeValue(request.desiredTime)
  const canConfirmDesired =
    canPropose &&
    Boolean(desiredStartTime) &&
    isoDateOnly(request.desiredDate) >= todayIso()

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

      {canConfirmDesired && desiredStartTime && (
        <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                Желаемое время клиента
              </p>
              <p className="text-lg font-medium">
                {formatDate(request.desiredDate)} · {desiredStartTime}
              </p>
              {request.desiredTime?.trim() &&
                request.desiredTime.trim() !== desiredStartTime && (
                  <p className="text-sm text-muted-foreground">
                    Клиент указал: {request.desiredTime}
                  </p>
                )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={confirmingDesired}
                onClick={() => void handleConfirmDesired()}
              >
                {confirmingDesired ? 'Подтверждаем…' : 'Подтвердить это время'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={openProposalModal}
              >
                Предложить своё время
              </Button>
            </div>
          </div>
          {desiredError && (
            <p className="rounded-xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
              {desiredError}
            </p>
          )}
        </div>
      )}

      {confirmedSlot && (
        <div className="space-y-1 rounded-2xl border border-primary/30 bg-primary/5 p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Запись подтверждена
          </p>
          <p className="text-lg font-medium">
            {formatDate(confirmedSlot.date)} · {confirmedSlot.startTime}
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

          </div>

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
                <span className="font-medium">{slot.startTime}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {pendingClientProposal && request.status !== 'CANCELLED' && (
        <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-5">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Клиент предлагает время
            </p>
            <p className="text-lg font-medium">
              {formatSlotDate(pendingClientProposal.proposedDate as string)},{' '}
              {pendingClientProposal.proposedStartTime}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={acceptingMessageId === pendingClientProposal.id}
              onClick={() => void handleAcceptProposal(pendingClientProposal)}
            >
              {acceptingMessageId === pendingClientProposal.id
                ? 'Подтверждаем…'
                : 'Подтвердить это время'}
            </Button>
            {canPropose && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={openProposalModal}
              >
                Предложить своё время
              </Button>
            )}
          </div>
          {acceptError && (
            <p className="text-sm text-destructive">{acceptError}</p>
          )}
        </div>
      )}

      <RequestChat
        messages={request.messages}
        viewer="MASTER"
        onSend={handleSendMessage}
        sending={chatSending}
        error={chatError}
        disabled={request.status === 'CANCELLED'}
        onAcceptProposal={handleAcceptProposal}
        onProposeNewTime={canPropose ? openProposalModal : undefined}
        acceptingMessageId={acceptingMessageId}
        acceptError={acceptError}
      />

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
                Добавьте от 1 до 4 вариантов времени — на один день или на
                разные даты. Клиент увидит все варианты и выберет удобный.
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

              <div className="space-y-2">
                <p className="text-sm font-medium">
                  Свободное время на день
                </p>

                {availabilityLoading && (
                  <p className="text-xs text-muted-foreground">
                    Подбираем свободное время…
                  </p>
                )}

                {availabilityError && (
                  <div className="space-y-2">
                    <p className="text-xs text-destructive">
                      {availabilityError}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setAvailabilityError(null)
                        setAvailabilityVersion((value) => value + 1)
                      }}
                    >
                      Повторить
                    </Button>
                  </div>
                )}

                {availability && !availabilityLoading && (
                  availability.slots.length === 0 ? (
                    <p className="rounded-xl border border-dashed px-3 py-2 text-xs text-muted-foreground">
                      На этот день свободного времени нет. Выберите другой
                      день или укажите точное время ниже.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {availability.slots.map((slot) => {
                        const selected = selectedSlots.some(
                          (item) =>
                            item.date === selectedDate &&
                            item.startTime === slot.startTime,
                        )

                        return (
                          <button
                            key={slot.startTime}
                            type="button"
                            onClick={() => toggleFreeSlot(slot.startTime)}
                            className={cn(
                              'h-9 rounded-lg border px-2 text-sm transition-colors',
                              selected
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'bg-background hover:bg-accent/60',
                            )}
                          >
                            {slot.startTime}
                          </button>
                        )
                      })}
                    </div>
                  )
                )}

                <p className="text-xs text-muted-foreground">
                  Можно выбрать несколько времён — до 4 вариантов. Для другого
                  дня смените дату и добавьте ещё.
                </p>
              </div>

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
              </div>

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
                        {formatSlotDate(slot.date)}, {slot.startTime} ×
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
