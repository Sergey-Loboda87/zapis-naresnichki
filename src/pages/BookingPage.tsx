import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { z } from 'zod'
import { getErrorMessage } from '@/api/client'
import { createRequest } from '@/api/requests'
import { Button } from '@/components/ui/button'
import { useService } from '@/features/catalog/useServices'
import { todayIso } from '@/lib/date'
import { formatDuration, formatPrice } from '@/lib/format'
import { addRequestToken } from '@/lib/requestTokens'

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
  const navigate = useNavigate()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<BookingValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      clientName: '',
      contact: '',
      desiredDate: '',
      comment: '',
    },
  })

  async function onSubmit(values: BookingValues) {
    if (!service) return

    try {
      const result = await createRequest({
        serviceSlug: service.slug,
        clientName: values.clientName,
        contact: values.contact,
        desiredDate: values.desiredDate,
        comment: values.comment?.trim() || undefined,
      })

      addRequestToken(result.token)
      navigate(`/sent/${result.token}`)
    } catch (reason) {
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

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <Link
          to={`/service/${service.slug}`}
          className="inline-block text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          ← Назад к услуге
        </Link>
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
