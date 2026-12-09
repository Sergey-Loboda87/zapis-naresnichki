import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchServiceMonthAvailability } from '@/api/availability'
import { getErrorMessage } from '@/api/client'
import { Button } from '@/components/ui/button'
import { useServices } from '@/features/catalog/useServices'
import {
  addMonths,
  formatDate,
  formatMonth,
  formatWeekday,
  monthDates,
  todayIso,
  todayMonth,
} from '@/lib/date'
import {
  formatDuration,
  formatPrice,
  formatTimeRange,
} from '@/lib/format'
import { cn } from '@/lib/utils'
import type { MonthAvailability } from '@/types/availability'

export function AvailabilityPage() {
  const { services, loading: servicesLoading, error: servicesError } =
    useServices()
  const [serviceSlug, setServiceSlug] = useState('')
  const [month, setMonth] = useState(todayMonth())
  const [selectedDate, setSelectedDate] = useState(todayIso())
  const [data, setData] = useState<MonthAvailability | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!serviceSlug) {
      setData(null)
      setLoading(false)
      setError(null)
      return
    }

    let cancelled = false
    setData(null)
    setLoading(true)
    setError(null)

    fetchServiceMonthAvailability(serviceSlug, month)
      .then((result) => {
        if (!cancelled) {
          setData(result)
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
  }, [month, serviceSlug, version])

  const days = useMemo(
    () => new Map((data?.days ?? []).map((day) => [day.date, day])),
    [data],
  )
  const calendar = useMemo(() => monthDates(month), [month])
  const selectedDay = days.get(selectedDate)
  const today = todayIso()

  function changeMonth(delta: number) {
    const next = addMonths(month, delta)
    setMonth(next)
    setSelectedDate(today.startsWith(next) ? today : `${next}-01`)
  }

  function goToday() {
    setMonth(todayMonth())
    setSelectedDate(today)
  }

  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          FOX_LASHES · Владивосток
        </p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Свободное время
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Сначала выберите услугу — от её длительности зависит свободное
          время. Затем выберите день и удобный слот.
        </p>
      </header>

      {servicesLoading && (
        <p className="text-sm text-muted-foreground">Загружаем услуги…</p>
      )}

      {servicesError && (
        <p className="text-sm text-destructive">{servicesError}</p>
      )}

      {!servicesLoading && services.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">1. Выберите услугу</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => {
              const selected = service.slug === serviceSlug

              return (
                <button
                  key={service.slug}
                  type="button"
                  onClick={() => setServiceSlug(service.slug)}
                  className={cn(
                    'rounded-2xl border bg-card p-4 text-left transition-colors',
                    selected
                      ? 'border-primary ring-2 ring-primary/20'
                      : 'hover:bg-accent/40',
                  )}
                >
                  <span className="block font-medium">{service.title}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {formatPrice(service.price)} ·{' '}
                    {formatDuration(service.durationMin)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {!serviceSlug && !servicesLoading && services.length > 0 && (
        <p className="rounded-2xl border border-dashed bg-card p-6 text-sm text-muted-foreground">
          Выберите услугу, чтобы увидеть свободное время мастера.
        </p>
      )}

      {loading && (
        <p className="text-sm text-muted-foreground">
          Загружаем календарь…
        </p>
      )}

      {error && (
        <div className="space-y-3 rounded-2xl border border-dashed bg-card p-6">
          <p className="text-sm text-destructive">{error}</p>
          <Button
            variant="outline"
            onClick={() => setVersion((value) => value + 1)}
          >
            Повторить
          </Button>
        </div>
      )}

      {data && !loading && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]">
          <div className="rounded-2xl border bg-card p-4 sm:p-6">
            <h2 className="mb-4 text-lg font-semibold">
              2. Выберите день
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => changeMonth(-1)}
                  aria-label="Предыдущий месяц"
                >
                  ‹
                </Button>
                <p className="min-w-44 text-center font-medium">
                  {formatMonth(month)}
                </p>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => changeMonth(1)}
                  aria-label="Следующий месяц"
                >
                  ›
                </Button>
              </div>
              <Button variant="ghost" onClick={goToday}>
                Сегодня
              </Button>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
              {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
              {Array.from({ length: calendar.offset }, (_, index) => (
                <div key={`empty-${index}`} />
              ))}

              {calendar.dates.map((date) => {
                const day = days.get(date)
                const free = day?.freeSlots.length ?? 0
                const disabled = !day || day.isClosed || free === 0
                const isSelected = date === selectedDate
                const isToday = date === today

                return (
                  <button
                    key={date}
                    type="button"
                    disabled={disabled}
                    onClick={() => setSelectedDate(date)}
                    aria-label={formatDate(date)}
                    className={cn(
                      'flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border text-sm transition-colors',
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : isToday
                          ? 'border-primary/50 bg-primary/5'
                          : 'bg-background hover:bg-accent/60',
                      disabled && 'cursor-not-allowed opacity-40',
                    )}
                  >
                    <span>{Number(date.slice(-2))}</span>
                    <span
                      className={cn(
                        'size-1.5 rounded-full',
                        isSelected
                          ? 'bg-primary-foreground'
                          : free > 0
                            ? 'bg-primary'
                            : 'bg-muted-foreground/30',
                      )}
                    />
                  </button>
                )
              })}
            </div>

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary" />
                есть свободное время
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-muted-foreground/30" />
                нет мест
              </span>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold">
                {formatDate(selectedDate)}
              </h2>
              <p className="text-sm text-muted-foreground">
                {formatWeekday(selectedDate)}
              </p>
            </div>

            {!selectedDay || selectedDay.isClosed ? (
              <p className="text-sm text-muted-foreground">
                В этот день мастер не принимает.
              </p>
            ) : selectedDay.freeSlots.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                На этот день свободного времени нет. Выберите другой день.
              </p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Рабочий день:{' '}
                  {formatTimeRange(
                    selectedDay.startTime,
                    selectedDay.endTime,
                  )}
                  {selectedDay.breakStart && selectedDay.breakEnd
                    ? ` · перерыв ${formatTimeRange(
                        selectedDay.breakStart,
                        selectedDay.breakEnd,
                      )}`
                    : ''}
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {selectedDay.freeSlots.map((slot) => (
                    <Button
                      key={slot.startTime}
                      asChild
                      variant="outline"
                      className="h-auto flex-col items-start gap-0.5 py-2"
                    >
                      <Link
                        to={`/booking/${serviceSlug}?date=${selectedDate}&time=${slot.startTime}`}
                      >
                        <span className="font-medium">
                          {formatTimeRange(slot.startTime, slot.endTime)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Записаться
                        </span>
                      </Link>
                    </Button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
