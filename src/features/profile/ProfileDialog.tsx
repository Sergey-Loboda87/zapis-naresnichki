import { Button } from '@/components/ui/button'
import { ProfileForm } from '@/features/profile/ProfileForm'

interface ProfileDialogProps {
  open: boolean
  onClose: () => void
}

export function ProfileDialog({ open, onClose }: ProfileDialogProps) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-dialog-title"
    >
      <div className="w-full max-w-md space-y-4 rounded-2xl border bg-card p-6 shadow-xl">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
            FOX_LASHES
          </p>
          <h2
            id="profile-dialog-title"
            className="text-2xl font-semibold tracking-tight"
          >
            Давайте познакомимся
          </h2>
          <p className="text-sm text-muted-foreground">
            Заполните имя и контакт один раз — мы будем подставлять их в новые
            заявки.
          </p>
        </div>

        <ProfileForm
          submitLabel="Сохранить и продолжить"
          onSaved={onClose}
        />

        <Button
          type="button"
          variant="ghost"
          className="w-full"
          onClick={onClose}
        >
          Позже
        </Button>
      </div>
    </div>
  )
}
