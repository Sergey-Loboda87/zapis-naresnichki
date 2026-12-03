import type { ReactNode } from 'react'

interface PagePlaceholderProps {
  title: string
  description: string
  children?: ReactNode
}

export function PagePlaceholder({
  title,
  description,
  children,
}: PagePlaceholderProps) {
  return (
    <section className="space-y-3">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
        {title}
      </h1>
      <p className="max-w-2xl text-muted-foreground">{description}</p>
      <div className="mt-6 rounded-2xl border border-dashed bg-card p-8 text-sm text-muted-foreground">
        {children ?? 'Экран в разработке'}
      </div>
    </section>
  )
}
