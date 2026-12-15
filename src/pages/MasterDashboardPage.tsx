import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  clearMasterToken,
  getErrorMessage,
  isUnauthorized,
} from '@/api/client'
import {
  fetchMasterRequests,
  updateMasterRequestStatus,
} from '@/api/requests'
import { Button } from '@/components/ui/button'
import { PushMasterCard } from '@/features/push/PushMasterCard'
import { DeleteRequestButton } from '@/features/requests/DeleteRequestButton'
import { formatDate, formatDateTime } from '@/lib/date'
import { formatPrice } from '@/lib/format'
import {
  requestStatusBadgeClass,
  requestStatusLabels,
  requestStatusList,
} from '@/lib/requestStatus'
import type { MasterRequest, RequestStatus } from '@/types/request'

const inputClass =
  'h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

export function MasterDashboardPage() {
  const navigate = useNavigate()
  const [requests, setRequests] = useState<MasterRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [statusError, setStatusError] = useState<{
    id: string
    message: string
  } | null>(null)
  const [phoneFilter, setPhoneFilter] = useState('')

  const phoneOptions = useMemo(
    () =>
      [...new Set(requests.map((item) => item.contact))].sort((a, b) =>
        a.localeCompare(b, 'ru'),
      ),
    [requests],
  )

  const filteredRequests = useMemo(() => {
    const rawQuery = phoneFilter.trim()
    if (!rawQuery) return requests

    const digitsQuery = rawQuery.replace(/\D/g, '')
    const lowerQuery = rawQuery.toLocaleLowerCase('ru-RU')

    return requests.filter((item) => {
      if (digitsQuery) {
        return item.contact.replace(/\D/g, '').includes(digitsQuery)
      }

      return item.contact.toLocaleLowerCase('ru-RU').includes(lowerQuery)
    })
  }, [phoneFilter, requests])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      setRequests(await fetchMasterRequests())
    } catch (reason) {
      if (isUnauthorized(reason)) {
        clearMasterToken()
        navigate('/master/login', { replace: true })
        return
      }
      setError(getErrorMessage(reason))
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    void load()
  }, [load])

  function logout() {
    clearMasterToken()
    navigate('/master/login', { replace: true })
  }

  async function changeStatus(id: string, status: RequestStatus) {
    setUpdatingId(id)
    setStatusError(null)

    try {
      const updated = await updateMasterRequestStatus(id, status)
      setRequests((items) =>
        items.map((item) =>
          item.id === id ? { ...item, status: updated.status } : item,
        ),
      )
    } catch (reason) {
      if (isUnauthorized(reason)) {
        clearMasterToken()
        navigate('/master/login', { replace: true })
        return
      }
      setStatusError({ id, message: getErrorMessage(reason) })
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Панель мастера
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Заявки
          </h1>
          <p className="text-muted-foreground">
            Новые обращения клиентов и их статусы.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => void load()}
            disabled={loading}
          >
            Обновить
          </Button>
          <Button variant="ghost" onClick={logout}>
            Выйти
          </Button>
        </div>
      </header>

      <PushMasterCard />

      <div className="flex flex-wrap gap-4">
        <Link
          to="/master/calendar"
          className="text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Календарь записей →
        </Link>
        <Link
          to="/master/schedule"
          className="text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          График работы →
        </Link>
      </div>

      {!loading && !error && requests.length > 0 && (
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border bg-card p-4">
          <label className="min-w-56 flex-1 space-y-1.5 text-sm font-medium">
            <span>Телефон клиента</span>
            <input
              value={phoneFilter}
              onChange={(event) => setPhoneFilter(event.target.value)}
              inputMode="tel"
              list="master-phone-list"
              placeholder="Начните вводить номер"
              className={inputClass}
            />
            <datalist id="master-phone-list">
              {phoneOptions.map((phone) => (
                <option key={phone} value={phone} />
              ))}
            </datalist>
          </label>

          {phoneFilter && (
            <Button variant="outline" onClick={() => setPhoneFilter('')}>
              Сбросить
            </Button>
          )}

          <p className="pb-2 text-xs text-muted-foreground">
            Показано {filteredRequests.length} из {requests.length}
          </p>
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
        <p className="text-sm text-muted-foreground">Пока нет заявок.</p>
      )}

      {!loading &&
        !error &&
        requests.length > 0 &&
        filteredRequests.length === 0 && (
          <div className="space-y-3 rounded-2xl border border-dashed bg-card p-6">
            <p className="text-sm text-muted-foreground">
              По номеру «{phoneFilter.trim()}» заявок нет.
            </p>
            <Button variant="outline" onClick={() => setPhoneFilter('')}>
              Показать всех
            </Button>
          </div>
        )}

      <div className="space-y-4">
        {filteredRequests.map((request) => (
          <article
            key={request.id}
            className="space-y-3 rounded-2xl border bg-card p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium">{request.clientName}</p>
                <p className="text-sm text-muted-foreground">
                  {request.service.title} ·{' '}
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
                <dt className="text-muted-foreground">Контакт</dt>
                <dd>{request.contact}</dd>
              </div>
            </dl>

            {request.comment && (
              <p className="rounded-lg bg-secondary/50 p-3 text-sm">
                {request.comment}
              </p>
            )}

            {request.lastMessage?.author === 'CLIENT' && (
              <p className="line-clamp-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
                <span className="font-medium">Сообщение клиента:</span>{' '}
                {request.lastMessage.text}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t pt-3">
              <label
                htmlFor={`status-${request.id}`}
                className="text-sm text-muted-foreground"
              >
                Статус
              </label>
              <select
                id={`status-${request.id}`}
                value={request.status}
                disabled={updatingId === request.id}
                onChange={(event) =>
                  void changeStatus(
                    request.id,
                    event.target.value as RequestStatus,
                  )
                }
                className="h-9 rounded-lg border bg-background px-2 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60"
              >
                {requestStatusList
                  .filter((status) =>
                    request.status === 'CONFIRMED'
                      ? status === 'CONFIRMED' || status === 'CANCELLED'
                      : status !== 'CONFIRMED',
                  )
                  .map((status) => (
                    <option key={status} value={status}>
                      {requestStatusLabels[status]}
                    </option>
                  ))}
              </select>
              {updatingId === request.id && (
                <span className="text-xs text-muted-foreground">
                  Сохраняем…
                </span>
              )}
              {statusError?.id === request.id && (
                <span className="text-xs text-destructive">
                  {statusError.message}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Создана {formatDateTime(request.createdAt)}
              </p>
              <div className="flex items-center gap-3">
                <DeleteRequestButton
                  requestId={request.id}
                  onDeleted={() =>
                    setRequests((items) =>
                      items.filter((item) => item.id !== request.id),
                    )
                  }
                />
                <Link
                  to={`/master/requests/${request.id}`}
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  Обработать →
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
