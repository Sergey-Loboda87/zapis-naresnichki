import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import {
  saveClientProfile,
  type ClientProfile,
} from '@/lib/clientProfile'

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Укажите имя')
    .max(100, 'Слишком длинное имя'),
  contact: z
    .string()
    .trim()
    .min(5, 'Укажите телефон или мессенджер')
    .max(100, 'Слишком длинный контакт'),
})

type ProfileValues = z.infer<typeof profileSchema>

const inputClass =
  'h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'

interface ProfileFormProps {
  initialProfile?: ClientProfile | null
  submitLabel?: string
  onSaved?: (profile: ClientProfile) => void
}

export function ProfileForm({
  initialProfile,
  submitLabel = 'Сохранить',
  onSaved,
}: ProfileFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: initialProfile?.name ?? '',
      contact: initialProfile?.contact ?? '',
    },
  })

  function onSubmit(values: ProfileValues) {
    const profile = {
      name: values.name.trim(),
      contact: values.contact.trim(),
    }

    saveClientProfile(profile)
    onSaved?.(profile)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <label className="space-y-1.5 text-sm font-medium">
        <span>Имя</span>
        <input
          {...register('name')}
          className={inputClass}
          placeholder="Как к вам обращаться"
          autoComplete="name"
        />
        {errors.name && (
          <span className="block text-xs text-destructive">
            {errors.name.message}
          </span>
        )}
      </label>

      <label className="space-y-1.5 text-sm font-medium">
        <span>Телефон или мессенджер</span>
        <input
          {...register('contact')}
          className={inputClass}
          placeholder="+7 999 123-45-67"
          autoComplete="tel"
        />
        {errors.contact && (
          <span className="block text-xs text-destructive">
            {errors.contact.message}
          </span>
        )}
      </label>

      <p className="text-xs text-muted-foreground">
        Данные хранятся только в этом браузере и подставляются в новые заявки.
      </p>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {submitLabel}
      </Button>
    </form>
  )
}
