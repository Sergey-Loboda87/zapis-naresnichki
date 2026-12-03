import { Link, useParams } from 'react-router-dom'
import { useService } from '@/features/catalog/useServices'
import { formatDuration, formatPrice } from '@/lib/format'

export function BookingPage() {
  const { slug } = useParams<{ slug: string }>()
  const { service, loading, error } = useService(slug)

  return (
    <section className="space-y-5">
      <Link
        to={service ? `/service/${service.slug}` : '/'}
        className="inline-block text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        ← Назад к услуге
      </Link>

      <div className="space-y-2">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          {service ? `Запись: ${service.title}` : 'Запись'}
        </h1>
        {loading && (
          <p className="text-sm text-muted-foreground">Загружаем услугу…</p>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {service && (
          <p className="text-muted-foreground">
            {formatPrice(service.price)} · {formatDuration(service.durationMin)}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-dashed bg-card p-8 text-sm text-muted-foreground">
        Форма записи появится на следующем этапе: дата, комментарий, имя и
        контакт с валидацией через React Hook Form + Zod.
      </div>
    </section>
  )
}
