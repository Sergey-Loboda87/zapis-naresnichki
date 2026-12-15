import { Suspense } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { useThemeStore } from '@/app/store/theme'
import { Button } from '@/components/ui/button'
import { useOnlineStatus } from '@/features/offline/useOffline'
import { cn } from '@/lib/utils'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-medium transition-all duration-200 sm:px-4 sm:text-sm',
    isActive
      ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20'
      : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
  )

export function MasterLayout() {
  const theme = useThemeStore((state) => state.theme)
  const toggleTheme = useThemeStore((state) => state.toggle)
  const online = useOnlineStatus()

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
          <Link
            to="/master"
            className="whitespace-nowrap font-display text-2xl font-semibold tracking-wide sm:text-[26px]"
          >
            <span className="bg-gradient-to-br from-primary via-foreground to-primary bg-clip-text text-transparent">
              FOX_LASHES
            </span>
            <span className="ml-2 hidden rounded-full bg-accent/80 px-2.5 py-0.5 align-middle font-sans text-[10px] font-semibold uppercase tracking-[0.15em] text-accent-foreground ring-1 ring-inset ring-primary/15 sm:inline">
              мастер
            </span>
          </Link>
          <nav className="flex items-center gap-0.5 sm:gap-1">
            <NavLink to="/master" end className={navLinkClass}>
              Заявки
            </NavLink>
            <NavLink to="/master/calendar" className={navLinkClass}>
              Календарь
            </NavLink>
            <NavLink to="/master/schedule" className={navLinkClass}>
              График
            </NavLink>
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 border border-border/70 bg-card/70 shadow-sm"
              onClick={toggleTheme}
              aria-label="Сменить тему"
            >
              {theme === 'dark' ? <Sun /> : <Moon />}
            </Button>
          </nav>
        </div>
      </header>

      {!online && (
        <div className="border-b bg-accent/60 px-4 py-2 text-center text-xs text-accent-foreground">
          Нет сети. Заявки и календарь обновятся, когда связь вернётся.
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">Загружаем экран…</p>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      <footer className="border-t border-border/60 py-8 text-center text-sm text-muted-foreground">
        <span className="font-display text-base tracking-wide text-foreground/80">
          FOX_LASHES
        </span>{' '}
        · панель мастера · Владивосток
      </footer>
    </div>
  )
}
