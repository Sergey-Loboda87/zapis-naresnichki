import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useServices } from '@/features/catalog/useServices'
import { formatDuration, formatPrice } from '@/lib/format'

export function CatalogPage() {
  const { services, loading, error, reload } = useServices()

  return (
    <section className="space-y-8">
      <header className="space-y-4">
        <p className="inline-flex items-center gap-2 rounded-full bg-card/70 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-primary shadow-sm ring-1 ring-inset ring-primary/15 backdrop-blur">
          <span className="size-1.5 rounded-full bg-primary" />
          FOX_LASHES · Владивосток
        </p>
        <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
          Услуги
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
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
                className="group overflow-hidden rounded-[1.75rem] border border-border/70 bg-card shadow-[var(--surface-shadow)] transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-[var(--surface-shadow-hover)]"
              >
                <div className="relative aspect-square overflow-hidden bg-secondary">
                  {service.photoUrl ? (
                    <img
                      src={service.photoUrl}
                      alt={`Работа мастера: ${service.title}`}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.05]"
                      loading={index === 0 ? 'eager' : 'lazy'}
                    />
                  ) : (
                    <div className="h-full w-full bg-secondary" />
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/25 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                  <span className="absolute right-3 top-3 rounded-full bg-background/85 px-3 py-1 text-xs font-semibold text-foreground shadow-sm backdrop-blur">
                    {formatDuration(service.durationMin)}
                  </span>
                </div>
                <div className="space-y-2.5 p-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-2xl font-semibold">{service.title}</h2>
                    <span className="whitespace-nowrap rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">
                      {formatPrice(service.price)}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                    {service.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          <p className="rounded-2xl border border-dashed border-primary/25 bg-card/60 p-5 text-sm text-muted-foreground backdrop-blur">
            Дополнительно: лучи +300 ₽, цветные вставки +300–800 ₽. Цены
            указаны в рублях.
          </p>
        </>
      )}
    </section>
  )
}
