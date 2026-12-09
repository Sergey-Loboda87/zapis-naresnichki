import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  clearMasterToken,
  getErrorMessage,
  isUnauthorized,
} from '@/api/client'
import { fetchMonthSchedule, fetchScheduleDay } from '@/api/schedule'
import { Button } from '@/components/ui/button'
import {
  addMonths,
  formatDate,
  formatMonth,
  formatWeekday,
  monthDates,
  todayIso,
  todayMonth,
} from '@/lib/date'
import { formatTimeRange } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { MonthSchedule, ScheduleDayDetail } from '@/types/schedule'

export function MasterCalendarPage() {
  const navigate = useNavigate()
  const [month, setMonth] = useState(todayMonth())
  const [selectedDate, setSelectedDate] = useState(todayIso())
  const [monthData, setMonthData] = useState<MonthSchedule | null>(null)
  const [dayData, setDayData] = useState<ScheduleDayDetail | null>(null)
  const [loadingMonth, setLoadingMonth] = useState(true)
  const [loadingDay, setLoadingDay] = useState(true)
  const [monthError, setMonthError] = useState<string | null>(null)
  const [dayError, setDayError] = useState<string | null>(null)

  const redirectToLogin = useCallback(() => {
    clearMasterToken()
    navigate('/master/login', { replace: true })
  }, [navigate])

  const loadMonth = useCallback(async () => {
    setLoadingMonth(true)
    setMonthError(null)

    try {
      setMonthData(await fetchMonthSchedule(month))
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        return
      }
      setMonthError(getErrorMessage(reason))
    } finally {
      setLoadingMonth(false)
    }
  }, [month, redirectToLogin])

  const loadDay = useCallback(async () => {
    setLoadingDay(true)
    setDayError(null)

    try {
      setDayData(await fetchScheduleDay(selectedDate))
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        return
      }
      setDayError(getErrorMessage(reason))
    } finally {
      setLoadingDay(false)
    }
  }, [selectedDate, redirectToLogin])

  useEffect(() => {
    void loadMonth()
  }, [loadMonth])

  useEffect(() => {
    void loadDay()
  }, [loadDay])

  const summaries = useMemo(
    () => new Map((monthData?.days ?? []).map((day) => [day.date, day])),
    [monthData],
  )
  const calendar = useMemo(() => monthDates(month), [month])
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

  const appointments = dayData?.slots ?? []
  const confirmedCount = appointments.filter(
    (slot) => slot.status === 'CONFIRMED',
  ).length
  const proposedCount = appointments.length - confirmedCount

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
          Панель мастера
        </p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Календарь записей
        </h1>
        <p className="text-muted-foreground">
          Клиенты по дате и времени. Рабочие часы и занятые блоки настраиваются
          на вкладке «График».
        </p>
      </header>

      <div className="rounded-2xl border bg-card p-4 sm:p-6">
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

        {loadingMonth && (
          <p className="mt-4 text-sm text-muted-foreground">
            Загружаем календарь…
          </p>
        )}

        {monthError && (
          <div className="mt-4 space-y-2">
            <p className="text-sm text-destructive">{monthError}</p>
            <Button variant="outline" onClick={() => void loadMonth()}>
              Повторить
            </Button>
          </div>
        )}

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
            const summary = summaries.get(date)
            const isSelected = date === selectedDate
            const isToday = date === today

            return (
              <button
                key={date}
                type="button"
                onClick={() => setSelectedDate(date)}
                aria-label={formatDate(date)}
                className={cn(
                  'flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border text-sm transition-colors',
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : isToday
                      ? 'border-primary/50 bg-primary/5'
                      : 'bg-background hover:bg-accent/60',
                  summary?.isClosed && !isSelected && 'text-muted-foreground',
                )}
              >
                <span className={summary?.isClosed ? 'line-through' : ''}>
                  {Number(date.slice(-2))}
                </span>
                <span className="flex h-1.5 items-center gap-1">
                  {summary?.confirmedCount ? (
                    <span
                      className={cn(
                        'size-1.5 rounded-full',
                        isSelected ? 'bg-primary-foreground' : 'bg-primary',
                      )}
                    />
                  ) : null}
                  {summary?.proposedCount ? (
                    <span
                      className={cn(
                        'size-1.5 rounded-full border',
                        isSelected
                          ? 'border-primary-foreground'
                          : 'border-primary',
                      )}
                    />
                  ) : null}
                </span>
              </button>
            )
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-primary" />
            подтверждено
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full border border-primary" />
            предложено
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-muted-foreground/40" />
            выходной
          </span>
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold">
              {formatDate(selectedDate)}
            </h2>
            <p className="text-sm text-muted-foreground">
              {formatWeekday(selectedDate)}
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            Подтверждено: {confirmedCount} · Предложено: {proposedCount}
          </p>
        </div>

        {loadingDay && (
          <p className="text-sm text-muted-foreground">Загружаем день…</p>
        )}

        {dayError && (
          <div className="space-y-2">
            <p className="text-sm text-destructive">{dayError}</p>
            <Button variant="outline" onClick={() => void loadDay()}>
              Повторить
            </Button>
          </div>
        )}

        {dayData && !loadingDay && appointments.length === 0 && (
          <p className="text-sm text-muted-foreground">
            На этот день клиентов нет.
          </p>
        )}

        {dayData && !loadingDay && appointments.length > 0 && (
          <ul className="space-y-2">
            {appointments.map((slot) => (
              <li
                key={slot.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-sm"
              >
                <div className="space-y-1">
                  <Link
                    to={`/master/requests/${slot.requestId}`}
                    className="font-medium hover:underline"
                  >
                    {slot.clientName}
                  </Link>
                  <p className="text-muted-foreground">
                    {slot.serviceTitle}
                  </p>
                  {slot.comment && (
                    <p className="whitespace-pre-wrap text-xs text-muted-foreground">
                      Комментарий: {slot.comment}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-medium">
                    {formatTimeRange(slot.startTime, slot.endTime)}
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-1 text-xs font-medium',
                      slot.status === 'CONFIRMED'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-primary/10 text-primary',
                    )}
                  >
                    {slot.status === 'CONFIRMED'
                      ? 'Подтверждено'
                      : 'Предложено'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
