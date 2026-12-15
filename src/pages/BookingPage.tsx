import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { z } from 'zod'
import { getErrorMessage, isNetworkError } from '@/api/client'
import { createRequest } from '@/api/requests'
import { Button } from '@/components/ui/button'
import { useService } from '@/features/catalog/useServices'
import { useClientProfile } from '@/features/profile/useClientProfile'
import {
  requestClientPushPermission,
  syncClientPush,
} from '@/features/push/syncClientPush'
import { saveClientProfile } from '@/lib/clientProfile'
import { formatDate, todayIso } from '@/lib/date'
import { formatDuration, formatPrice } from '@/lib/format'
import { enqueueRequest } from '@/lib/offlineQueue'
import { addRequestToken } from '@/lib/requestTokens'
import { STANDARD_SLOT_STARTS } from '@/lib/slots'

const bookingSchema = z.object({
  clientName: z
    .string()
    .trim()
    .min(2, 'Укажите имя')
    .max(100, 'Слишком длинное имя'),
  contact: z
    .string()
    .trim()
    .min(5, 'Укажите телефон или мессенджер')
    .max(100, 'Слишком длинный контакт'),
  desiredDate: z
    .string()
    .min(1, 'Выберите дату')
    .refine((value) => value >= todayIso(), 'Дата не может быть в прошлом'),
  desiredTime: z
    .string()
    .optional()
    .refine(
      (value) => !value || STANDARD_SLOT_STARTS.includes(value),
      'Недопустимое время',
    ),
  comment: z
    .string()
    .trim()
    .max(500, 'Не больше 500 символов')
    .optional(),
})

type BookingValues = z.infer<typeof bookingSchema>

const inputClass =
  'h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

export function BookingPage() {
  const { slug } = useParams<{ slug: string }>()
  const { service, loading, error } = useService(slug)
  const profile = useClientProfile()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const queryDate = searchParams.get('date') ?? ''
  const queryTime = searchParams.get('time') ?? ''
  const initialDate =
    /^\d{4}-\d{2}-\d{2}$/.test(queryDate) && queryDate >= todayIso()
      ? queryDate
      : ''
  const initialTime = STANDARD_SLOT_STARTS.includes(queryTime)
    ? queryTime
    : ''
  const [queued, setQueued] = useState<{
    clientName: string
    desiredDate: string
    desiredTime?: string
  } | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<BookingValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      clientName: profile?.name ?? '',
      contact: profile?.contact ?? '',
      desiredDate: initialDate,
      desiredTime: initialTime,
      comment: '',
    },
  })

  async function onSubmit(values: BookingValues) {
    if (!service) return

    requestClientPushPermission()

    saveClientProfile({
      name: values.clientName,
      contact: values.contact,
    })

    const input = {
      serviceSlug: service.slug,
      clientName: values.clientName,
      contact: values.contact,
      desiredDate: values.desiredDate,
      desiredTime: values.desiredTime || undefined,
      comment: values.comment?.trim() || undefined,
    }

    const queueForLater = () => {
      try {
        enqueueRequest(input)
        setQueued({
          clientName: values.clientName,
          desiredDate: values.desiredDate,
          desiredTime: values.desiredTime || undefined,
        })
      } catch {
        setError('root', {
          message: 'Не удалось сохранить заявку. Попробуйте ещё раз.',
        })
      }
    }

    if (!navigator.onLine) {
      queueForLater()
      return
    }

    try {
      const result = await createRequest(input)

      addRequestToken(result.token)
      void syncClientPush([result.token])
      navigate(`/sent/${result.token}`)
    } catch (reason) {
      if (isNetworkError(reason)) {
        queueForLater()
        return
      }

      setError('root', { message: getErrorMessage(reason) })
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Загружаем услугу…</p>
  }

  if (!service) {
    return (
      <section className="space-y-4">
        <h1 className="text-4xl font-semibold tracking-tight">
          Услуга не найдена
        </h1>
        <p className="text-muted-foreground">{error}</p>
        <Button asChild variant="outline">
          <Link to="/">В каталог</Link>
        </Button>
      </section>
    )
  }

  if (queued) {
    return (
      <section className="mx-auto max-w-2xl space-y-6">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Заявка
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Заявка сохранена
          </h1>
          <p className="text-muted-foreground">
            Нет сети — отправим заявку автоматически, как только появится
            интернет.
          </p>
        </div>

        <div className="space-y-3 rounded-2xl border bg-card p-6">
          <p className="text-lg font-medium">{service.title}</p>
          <p className="text-sm text-muted-foreground">
            Желаемая дата: {formatDate(queued.desiredDate)}
            {queued.desiredTime ? `, ${queued.desiredTime}` : ''}
          </p>
          <p className="text-sm text-muted-foreground">
            Имя: {queued.clientName}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/requests">Мои заявки</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/">В каталог</Link>
          </Button>
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <Link
            to={`/service/${service.slug}`}
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            ← Назад к услуге
          </Link>
          <Link
            to="/calendar"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Свободное время мастера →
          </Link>
        </div>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Запись: {service.title}
        </h1>
        <p className="text-muted-foreground">
          {formatPrice(service.price)} ·{' '}
          {formatDuration(service.durationMin)}
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-5 rounded-2xl border bg-card p-6"
        noValidate
      >
        <p className="rounded-lg bg-secondary/40 p-3 text-xs text-muted-foreground">
          {profile ? (
            <>
              Имя и контакт подставлены из{' '}
              <Link to="/profile" className="font-medium text-foreground underline">
                профиля
              </Link>
              . Если что-то изменилось — поправьте здесь или в профиле.
            </>
          ) : (
            <>
              Заполните имя и контакт один раз — сохраним их в профиль и будем
              подставлять в следующие заявки.
            </>
          )}
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium">
            <span>Имя</span>
            <input
              {...register('clientName')}
              className={inputClass}
              placeholder="Как к вам обращаться"
              autoComplete="name"
            />
            {errors.clientName && (
              <span className="block text-xs text-destructive">
                {errors.clientName.message}
              </span>
            )}
          </label>

          <label className="space-y-1.5 text-sm font-medium">
            <span>Телефон или мессенджер</span>
            <input
              {...register('contact')}
              className={inputClass}
              placeholder="+7 999 123-45-67"
              autoComplete="tel"
            />
            {errors.contact && (
              <span className="block text-xs text-destructive">
                {errors.contact.message}
              </span>
            )}
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium">
            <span>Желаемая дата</span>
            <input
              {...register('desiredDate')}
              type="date"
              min={todayIso()}
              className={inputClass}
            />
            {errors.desiredDate && (
              <span className="block text-xs text-destructive">
                {errors.desiredDate.message}
              </span>
            )}
          </label>

          <label className="space-y-1.5 text-sm font-medium">
            <span>Желаемое время</span>
            <select
              {...register('desiredTime')}
              className={inputClass}
            >
              <option value="">Любое</option>
              {STANDARD_SLOT_STARTS.map((time) => (
                <option key={time} value={time}>
                  {time}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="space-y-1.5 text-sm font-medium">
          <span>Комментарий</span>
          <textarea
            {...register('comment')}
            rows={4}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            placeholder="Длина, изгиб, желаемый эффект"
          />
          {errors.comment && (
            <span className="block text-xs text-destructive">
              {errors.comment.message}
            </span>
          )}
        </label>

        {errors.root && (
          <p className="text-sm text-destructive">{errors.root.message}</p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Отправляя заявку, вы соглашаетесь на обработку персональных данных.
          </p>
          <Button type="submit" size="lg" disabled={isSubmitting}>
            {isSubmitting ? 'Отправляем…' : 'Отправить заявку'}
          </Button>
        </div>
      </form>
    </section>
  )
}
