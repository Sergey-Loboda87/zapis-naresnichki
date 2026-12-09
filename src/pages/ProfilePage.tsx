import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { ProfileForm } from '@/features/profile/ProfileForm'
import { useClientProfile } from '@/features/profile/useClientProfile'

export function ProfilePage() {
  const profile = useClientProfile()
  const [saved, setSaved] = useState(false)

  return (
    <section className="mx-auto max-w-xl space-y-6">
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          Клиент
        </p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Профиль
        </h1>
        <p className="text-muted-foreground">
          {profile
            ? 'Эти данные автоматически подставляются в форму новой записи.'
            : 'Заполните имя и контакт один раз — дальше заявки будут создаваться без повторного ввода.'}
        </p>
      </div>

      <div className="rounded-2xl border bg-card p-6">
        <ProfileForm
          initialProfile={profile}
          submitLabel={profile ? 'Сохранить изменения' : 'Сохранить профиль'}
          onSaved={() => setSaved(true)}
        />

        {saved && (
          <p className="mt-4 rounded-lg bg-primary/5 p-3 text-sm text-primary">
            Профиль сохранён. Данные будут подставляться в новые заявки.
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <Link to="/">В каталог</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link to="/requests">Мои заявки</Link>
        </Button>
      </div>
    </section>
  )
}
