import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useServices } from '@/features/catalog/useServices'
import { formatDuration, formatPrice } from '@/lib/format'

export function CatalogPage() {
  const { services, loading, error, reload } = useServices()

  return (
    <section className="space-y-8">
      <header className="space-y-3">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          FOX_LASHES · Владивосток
        </p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Услуги
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Выберите объём наращивания: цена фиксированная, длительность указана
          для подбора времени.
        </p>
      </header>

      {loading && (
        <p className="text-sm text-muted-foreground">Загружаем услуги…</p>
      )}

      {error && (
        <div className="space-y-3 rounded-2xl border border-dashed bg-card p-6">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="outline" onClick={reload}>
            Повторить
          </Button>
        </div>
      )}

      {!loading && !error && services.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Каталог пока пуст — услуги скоро появятся.
        </p>
      )}

      {!loading && !error && services.length > 0 && (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => (
              <Link
                key={service.id}
                to={`/service/${service.slug}`}
                className="group overflow-hidden rounded-2xl border bg-card transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="aspect-square overflow-hidden bg-secondary">
                  {service.photoUrl ? (
                    <img
                      src={service.photoUrl}
                      alt={`Работа мастера: ${service.title}`}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      loading={index === 0 ? 'eager' : 'lazy'}
                    />
                  ) : (
                    <div className="h-full w-full bg-secondary" />
                  )}
                </div>
                <div className="space-y-2 p-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-xl font-semibold">{service.title}</h2>
                    <span className="whitespace-nowrap font-medium text-primary">
                      {formatPrice(service.price)}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {service.description}
                  </p>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    {formatDuration(service.durationMin)}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          <p className="rounded-xl border border-dashed bg-secondary/50 p-4 text-sm text-muted-foreground">
            Дополнительно: лучи +300 ₽, цветные вставки +300–800 ₽. Цены
            указаны в рублях.
          </p>
        </>
      )}
    </section>
  )
}
