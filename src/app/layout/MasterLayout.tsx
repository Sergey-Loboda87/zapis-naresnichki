import { Suspense } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { useThemeStore } from '@/app/store/theme'
import { Button } from '@/components/ui/button'
import { useOnlineStatus } from '@/features/offline/useOffline'
import { cn } from '@/lib/utils'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'whitespace-nowrap rounded-lg px-1.5 py-2 text-[13px] font-medium transition-colors sm:px-3 sm:text-sm',
    isActive
      ? 'bg-accent text-accent-foreground'
      : 'text-muted-foreground hover:text-foreground',
  )

export function MasterLayout() {
  const theme = useThemeStore((state) => state.theme)
  const toggleTheme = useThemeStore((state) => state.toggle)
  const online = useOnlineStatus()

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          <Link
            to="/master"
            className="whitespace-nowrap font-display text-xl font-semibold tracking-wide sm:text-2xl"
          >
            FOX_LASHES
            <span className="ml-2 hidden rounded-full bg-secondary px-2 py-0.5 align-middle text-[10px] font-medium uppercase tracking-[0.15em] text-secondary-foreground sm:inline">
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
              className="shrink-0"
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

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">Загружаем экран…</p>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        FOX_LASHES · панель мастера · Владивосток
      </footer>
    </div>
  )
}
