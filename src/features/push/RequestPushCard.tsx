import { Button } from '@/components/ui/button'
import { isIos, isStandalone } from '@/lib/push'
import { usePushSetup } from './usePushSetup'

const descriptions = {
  checking: 'Проверяем настройки…',
  unsupported: 'Браузер не поддерживает push-уведомления.',
  unconfigured: 'На сервере не настроены VAPID-ключи.',
  disabled:
    'Включите один раз — уведомления будут приходить по всем вашим заявкам.',
  enabled: 'Уведомления включены для всех ваших заявок.',
}

export function RequestPushCard({ token }: { token: string }) {
  const { state, busy, error, enable, disable } = usePushSetup('CLIENT', token)
  const showIosNote = isIos() && !isStandalone()

  return (
    <div className="space-y-2 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Уведомления</p>
          <p className="text-xs text-muted-foreground">
            {descriptions[state]}
          </p>
        </div>

        {state === 'disabled' && (
          <Button size="sm" onClick={() => void enable()} disabled={busy}>
            {busy ? 'Включаем…' : 'Включить'}
          </Button>
        )}

        {state === 'enabled' && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => void disable()}
            disabled={busy}
          >
            {busy ? 'Отключаем…' : 'Отключить'}
          </Button>
        )}
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      {showIosNote && (
        <p className="text-xs text-muted-foreground">
          На iPhone уведомления работают после установки приложения на экран
          «Домой».
        </p>
      )}
    </div>
  )
}
