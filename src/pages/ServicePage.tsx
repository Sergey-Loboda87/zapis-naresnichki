import { Link, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useService } from '@/features/catalog/useServices'
import { formatDuration, formatPrice } from '@/lib/format'

export function ServicePage() {
  const { slug } = useParams<{ slug: string }>()
  const { service, loading, error } = useService(slug)

  if (loading) {
    return <p className="text-sm text-muted-foreground">Загружаем услугу…</p>
  }

  if (!service) {
    return (
      <section className="space-y-4">
        <h1 className="text-4xl font-semibold tracking-tight">
          Услуга не найдена
        </h1>
        <p className="text-muted-foreground">
          {error ?? 'Возможно, ссылка устарела — вернитесь в каталог.'}
        </p>
        <Button asChild variant="outline">
          <Link to="/">В каталог</Link>
        </Button>
      </section>
    )
  }

  return (
    <article className="grid gap-8 lg:grid-cols-2 lg:items-start">
      {service.photoUrl ? (
        <img
          src={service.photoUrl}
          alt={`Работа мастера: ${service.title}`}
          className="aspect-square w-full rounded-2xl border object-cover"
        />
      ) : (
        <div className="aspect-square w-full rounded-2xl border bg-secondary" />
      )}

      <div className="space-y-5">
        <Link
          to="/"
          className="inline-block text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          ← Все услуги
        </Link>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          {service.title}
        </h1>
        <p className="text-2xl font-medium text-primary">
          {formatPrice(service.price)}
        </p>
        <p className="text-muted-foreground">{service.description}</p>
        <p className="text-sm text-muted-foreground">
          Длительность: {formatDuration(service.durationMin)}
        </p>
        <p className="rounded-xl border border-dashed bg-secondary/50 p-4 text-sm text-muted-foreground">
          Дополнительно: лучи +300 ₽, цветные вставки +300–800 ₽.
        </p>
        <Button asChild size="lg">
          <Link to={`/booking/${service.slug}`}>Записаться</Link>
        </Button>
      </div>
    </article>
  )
}
