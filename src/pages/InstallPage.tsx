import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

interface InstallPageProps {
  appName: string
  shortName: string
  description: string
  openPath: string
}

function isStandaloneMode() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function isIosDevice() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
}

export function InstallPage({
  appName,
  shortName,
  description,
  openPath,
}: InstallPageProps) {
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(isStandaloneMode)
  const [installing, setInstalling] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const ios = isIosDevice()

  useEffect(() => {
    const handlePrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
    }
    const handleInstalled = () => {
      setInstalled(true)
      setInstallPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', handlePrompt)
    window.addEventListener('appinstalled', handleInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  async function handleInstall() {
    if (!installPrompt) {
      setShowHint(true)
      return
    }

    setInstalling(true)

    try {
      await installPrompt.prompt()
      const choice = await installPrompt.userChoice

      if (choice.outcome === 'accepted') {
        setInstalled(true)
      }

      setInstallPrompt(null)
    } finally {
      setInstalling(false)
    }
  }

  return (
    <section className="mx-auto max-w-xl space-y-6">
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          {shortName}
        </p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Установка приложения
        </h1>
        <p className="text-muted-foreground">{description}</p>
      </div>

      <div className="space-y-4 rounded-2xl border bg-card p-6">
        {installed ? (
          <>
            <p className="font-medium">{appName} уже установлено</p>
            <p className="text-sm text-muted-foreground">
              Откройте приложение с иконки на главном экране или перейдите
              на главный экран.
            </p>
            <Button asChild size="lg" className="w-full">
              <Link to={openPath}>Открыть приложение</Link>
            </Button>
          </>
        ) : (
          <>
            <p className="font-medium">
              Установить {appName} на телефон?
            </p>
            <p className="text-sm text-muted-foreground">
              Приложение откроется на весь экран, без адресной строки браузера.
            </p>

            {!ios && (
              <Button
                size="lg"
                className="w-full"
                disabled={installing}
                onClick={() => void handleInstall()}
              >
                {installing
                  ? 'Открываем установку…'
                  : 'Установить приложение'}
              </Button>
            )}

            {!ios && installPrompt && (
              <p className="text-xs text-muted-foreground">
                Нажмите «Установить приложение» и подтвердите установку
                в системном окне.
              </p>
            )}

            {ios && (
              <div className="space-y-2 rounded-xl bg-secondary/50 p-4 text-sm">
                <p className="font-medium">На iPhone (Safari):</p>
                <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
                  <li>Нажмите «Поделиться» внизу экрана.</li>
                  <li>Выберите «На экран Домой».</li>
                  <li>Нажмите «Добавить».</li>
                </ol>
                <p className="text-xs text-muted-foreground">
                  Открывать приложение нужно с иконки на экране «Домой».
                </p>
              </div>
            )}

            {!ios && !installPrompt && showHint && (
              <div className="space-y-2 rounded-xl bg-secondary/50 p-4 text-sm">
                <p className="font-medium">Если окно установки не появилось:</p>
                <p className="text-muted-foreground">
                  Откройте меню браузера (⋮) и выберите «Установить
                  приложение» или «Добавить на главный экран».
                </p>
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <Link to={openPath}>Перейти в приложение</Link>
        </Button>
      </div>
    </section>
  )
}
