import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  clearMasterToken,
  getErrorMessage,
  isUnauthorized,
} from '@/api/client'
import {
  createBusyBlock,
  deleteBusyBlock,
  fetchScheduleDay,
  saveScheduleDay,
} from '@/api/schedule'
import { Button } from '@/components/ui/button'
import { formatDate, formatWeekday, todayIso } from '@/lib/date'
import { formatTimeRange } from '@/lib/format'
import type { ScheduleDayDetail } from '@/types/schedule'

const inputClass =
  'h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60'

const defaultScheduleForm = {
  startTime: '09:00',
  endTime: '22:00',
  breakStart: '',
  breakEnd: '',
  isClosed: false,
  note: '',
}

type ScheduleForm = typeof defaultScheduleForm

export function MasterSchedulePage() {
  const navigate = useNavigate()
  const [selectedDate, setSelectedDate] = useState(todayIso())
  const [dayData, setDayData] = useState<ScheduleDayDetail | null>(null)
  const [loadingDay, setLoadingDay] = useState(true)
  const [dayError, setDayError] = useState<string | null>(null)

  const [scheduleForm, setScheduleForm] =
    useState<ScheduleForm>(defaultScheduleForm)
  const [savingSchedule, setSavingSchedule] = useState(false)
  const [scheduleError, setScheduleError] = useState<string | null>(null)

  const [busyForm, setBusyForm] = useState({
    startTime: '13:00',
    endTime: '14:00',
    reason: '',
  })
  const [savingBusy, setSavingBusy] = useState(false)
  const [busyError, setBusyError] = useState<string | null>(null)

  const redirectToLogin = useCallback(() => {
    clearMasterToken()
    navigate('/master/login', { replace: true })
  }, [navigate])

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
    void loadDay()
  }, [loadDay])

  useEffect(() => {
    if (!dayData) return

    setScheduleForm({
      startTime: dayData.schedule.startTime,
      endTime: dayData.schedule.endTime,
      breakStart: dayData.schedule.breakStart ?? '',
      breakEnd: dayData.schedule.breakEnd ?? '',
      isClosed: dayData.schedule.isClosed,
      note: dayData.schedule.note ?? '',
    })
    setScheduleError(null)
  }, [dayData])

  async function handleSaveSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSavingSchedule(true)
    setScheduleError(null)

    try {
      await saveScheduleDay(selectedDate, {
        startTime: scheduleForm.startTime,
        endTime: scheduleForm.endTime,
        breakStart: scheduleForm.breakStart || null,
        breakEnd: scheduleForm.breakEnd || null,
        isClosed: scheduleForm.isClosed,
        note: scheduleForm.note.trim() || null,
      })
      await loadDay()
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        return
      }
      setScheduleError(getErrorMessage(reason))
    } finally {
      setSavingSchedule(false)
    }
  }

  async function handleResetSchedule() {
    setSavingSchedule(true)
    setScheduleError(null)

    try {
      await saveScheduleDay(selectedDate, {
        startTime: defaultScheduleForm.startTime,
        endTime: defaultScheduleForm.endTime,
        breakStart: null,
        breakEnd: null,
        isClosed: false,
        note: null,
      })
      await loadDay()
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        return
      }
      setScheduleError(getErrorMessage(reason))
    } finally {
      setSavingSchedule(false)
    }
  }

  async function handleAddBusy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (busyForm.startTime >= busyForm.endTime) {
      setBusyError('Начало должно быть раньше окончания')
      return
    }

    setSavingBusy(true)
    setBusyError(null)

    try {
      await createBusyBlock({
        date: selectedDate,
        startTime: busyForm.startTime,
        endTime: busyForm.endTime,
        reason: busyForm.reason.trim() || null,
      })
      setBusyForm({ startTime: '13:00', endTime: '14:00', reason: '' })
      await loadDay()
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        return
      }
      setBusyError(getErrorMessage(reason))
    } finally {
      setSavingBusy(false)
    }
  }

  async function handleDeleteBusy(id: string) {
    setBusyError(null)

    try {
      await deleteBusyBlock(id)
      await loadDay()
    } catch (reason) {
      if (isUnauthorized(reason)) {
        redirectToLogin()
        return
      }
      setBusyError(getErrorMessage(reason))
    }
  }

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
          График работы
        </h1>
        <p className="text-muted-foreground">
          Рабочие часы, перерыв, выходные и занятые блоки. По этим данным
          подбираются слоты для клиентов.
        </p>
        <Link
          to="/master/calendar"
          className="inline-block text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Календарь записей →
        </Link>
      </header>

      <div className="space-y-5 rounded-2xl border bg-card p-4 sm:p-6">
        <label className="block max-w-xs space-y-1.5 text-sm font-medium">
          <span>День</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(event) => setSelectedDate(event.target.value)}
            className={inputClass}
          />
        </label>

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

        {dayData && !loadingDay && (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-xl font-semibold">
                  {formatDate(selectedDate)}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {formatWeekday(selectedDate)}
                  {dayData.schedule.isClosed
                    ? ' · выходной'
                    : ` · ${formatTimeRange(dayData.schedule.startTime, dayData.schedule.endTime)}`}
                </p>
              </div>
              {!dayData.schedule.custom && (
                <span className="text-xs text-muted-foreground">
                  Стандартный график
                </span>
              )}
            </div>

            <p className="text-xs text-muted-foreground">
              Быстрые старты для предложения клиенту: 09:00, 11:30, 14:30,
              18:00. В заявке можно указать и точное время.
            </p>

            <form onSubmit={handleSaveSchedule} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm font-medium">
                  <span>Начало дня</span>
                  <input
                    type="time"
                    value={scheduleForm.startTime}
                    disabled={scheduleForm.isClosed}
                    onChange={(event) =>
                      setScheduleForm((form) => ({
                        ...form,
                        startTime: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  <span>Окончание дня</span>
                  <input
                    type="time"
                    value={scheduleForm.endTime}
                    disabled={scheduleForm.isClosed}
                    onChange={(event) =>
                      setScheduleForm((form) => ({
                        ...form,
                        endTime: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  <span>Перерыв с</span>
                  <input
                    type="time"
                    value={scheduleForm.breakStart}
                    disabled={scheduleForm.isClosed}
                    onChange={(event) =>
                      setScheduleForm((form) => ({
                        ...form,
                        breakStart: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  <span>Перерыв до</span>
                  <input
                    type="time"
                    value={scheduleForm.breakEnd}
                    disabled={scheduleForm.isClosed}
                    onChange={(event) =>
                      setScheduleForm((form) => ({
                        ...form,
                        breakEnd: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={scheduleForm.isClosed}
                  onChange={(event) =>
                    setScheduleForm((form) => ({
                      ...form,
                      isClosed: event.target.checked,
                    }))
                  }
                  className="size-4 rounded border"
                />
                Выходной день
              </label>

              <label className="space-y-1.5 text-sm font-medium">
                <span>Заметка</span>
                <input
                  value={scheduleForm.note}
                  onChange={(event) =>
                    setScheduleForm((form) => ({
                      ...form,
                      note: event.target.value,
                    }))
                  }
                  maxLength={300}
                  placeholder="Например, выездной день"
                  className={inputClass}
                />
              </label>

              {scheduleError && (
                <p className="text-sm text-destructive">{scheduleError}</p>
              )}

              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={savingSchedule}>
                  {savingSchedule ? 'Сохраняем…' : 'Сохранить график'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingSchedule}
                  onClick={() => void handleResetSchedule()}
                >
                  Сбросить к 09:00–22:00
                </Button>
              </div>
            </form>

            <div className="space-y-3 border-t pt-4">
              <h3 className="font-medium">Занятые блоки</h3>

              {dayData.busyBlocks.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Нет занятых блоков.
                </p>
              ) : (
                <ul className="space-y-2">
                  {dayData.busyBlocks.map((block) => (
                    <li
                      key={block.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-secondary/50 px-3 py-2 text-sm"
                    >
                      <span>
                        <span className="font-medium">
                          {formatTimeRange(block.startTime, block.endTime)}
                        </span>
                        {block.reason ? ` · ${block.reason}` : ''}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDeleteBusy(block.id)}
                      >
                        Удалить
                      </Button>
                    </li>
                  ))}
                </ul>
              )}

              <form
                onSubmit={handleAddBusy}
                className="grid gap-3 sm:grid-cols-[auto_auto_1fr_auto] sm:items-end"
              >
                <label className="space-y-1.5 text-sm font-medium">
                  <span>С</span>
                  <input
                    type="time"
                    value={busyForm.startTime}
                    onChange={(event) =>
                      setBusyForm((form) => ({
                        ...form,
                        startTime: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  <span>До</span>
                  <input
                    type="time"
                    value={busyForm.endTime}
                    onChange={(event) =>
                      setBusyForm((form) => ({
                        ...form,
                        endTime: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  <span>Причина</span>
                  <input
                    value={busyForm.reason}
                    onChange={(event) =>
                      setBusyForm((form) => ({
                        ...form,
                        reason: event.target.value,
                      }))
                    }
                    maxLength={200}
                    placeholder="Обед, личные дела"
                    className={inputClass}
                  />
                </label>
                <Button type="submit" disabled={savingBusy}>
                  {savingBusy ? 'Добавляем…' : 'Добавить'}
                </Button>
              </form>

              {busyError && (
                <p className="text-sm text-destructive">{busyError}</p>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  )
}
