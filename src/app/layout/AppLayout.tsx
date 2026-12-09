import { Suspense, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { CalendarDays, Moon, Sun, UserRound } from 'lucide-react'
import { useThemeStore } from '@/app/store/theme'
import { Button } from '@/components/ui/button'
import {
  useOfflineSync,
  useOnlineStatus,
} from '@/features/offline/useOffline'
import { ProfileDialog } from '@/features/profile/ProfileDialog'
import { useClientProfile } from '@/features/profile/useClientProfile'
import { cn } from '@/lib/utils'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'whitespace-nowrap rounded-lg px-1.5 py-2 text-[13px] font-medium transition-colors sm:px-3 sm:text-sm',
    isActive
      ? 'bg-accent text-accent-foreground'
      : 'text-muted-foreground hover:text-foreground',
  )

export function AppLayout() {
  const theme = useThemeStore((state) => state.theme)
  const toggleTheme = useThemeStore((state) => state.toggle)
  const online = useOnlineStatus()
  const profile = useClientProfile()
  const location = useLocation()
  const [profilePromptClosed, setProfilePromptClosed] = useState(false)

  useOfflineSync()

  const showProfilePrompt =
    location.pathname === '/' && !profile && !profilePromptClosed

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          <Link
            to="/"
            className="whitespace-nowrap font-display text-xl font-semibold tracking-wide sm:text-2xl"
          >
            FOX_LASHES
          </Link>
          <nav className="flex items-center gap-0.5 sm:gap-1">
            <NavLink to="/" end className={navLinkClass}>
              Услуги
            </NavLink>
            <NavLink to="/requests" className={navLinkClass}>
              Заявки
            </NavLink>
            <NavLink
              to="/calendar"
              aria-label="Свободное время"
              className={({ isActive }) =>
                cn(navLinkClass({ isActive }), 'flex items-center gap-1.5')
              }
            >
              <CalendarDays className="size-4" />
              <span className="hidden sm:inline">Время</span>
            </NavLink>
            <NavLink
              to="/profile"
              aria-label="Профиль"
              className={({ isActive }) =>
                cn(navLinkClass({ isActive }), 'flex items-center gap-1.5')
              }
            >
              <UserRound className="size-4" />
              <span className="hidden sm:inline">Профиль</span>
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
          Нет сети. Каталог доступен из кэша, новые заявки сохранятся и
          отправятся автоматически.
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
        FOX_LASHES · Владивосток
      </footer>

      <ProfileDialog
        open={showProfilePrompt}
        onClose={() => setProfilePromptClosed(true)}
      />
    </div>
  )
}
