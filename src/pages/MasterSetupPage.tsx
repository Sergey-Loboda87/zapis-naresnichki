import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { getErrorMessage, setMasterToken } from '@/api/client'
import { fetchMasterStatus, setupMaster } from '@/api/requests'
import { Button } from '@/components/ui/button'

const setupSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Пароль должен быть не короче 8 символов')
      .max(128, 'Пароль слишком длинный'),
    confirm: z.string().min(1, 'Повторите пароль'),
  })
  .refine((values) => values.password === values.confirm, {
    path: ['confirm'],
    message: 'Пароли не совпадают',
  })

type SetupValues = z.infer<typeof setupSchema>

export function MasterSetupPage() {
  const navigate = useNavigate()
  const [checking, setChecking] = useState(true)
  const [initialized, setInitialized] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<SetupValues>({
    resolver: zodResolver(setupSchema),
    defaultValues: { password: '', confirm: '' },
  })

  useEffect(() => {
    let cancelled = false

    fetchMasterStatus()
      .then(({ initialized: value }) => {
        if (!cancelled) setInitialized(value)
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setChecking(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  async function onSubmit(values: SetupValues) {
    try {
      const { token } = await setupMaster(values.password)
      setMasterToken(token)
      navigate('/master', { replace: true })
    } catch (reason) {
      setError('root', { message: getErrorMessage(reason) })
    }
  }

  if (checking) {
    return (
      <p className="text-sm text-muted-foreground">
        Проверяем настройки входа…
      </p>
    )
  }

  if (initialized) {
    return (
      <section className="mx-auto max-w-md space-y-4">
        <h1 className="text-4xl font-semibold tracking-tight">
          Пароль уже задан
        </h1>
        <p className="text-muted-foreground">
          Войдите с паролем, который вы придумали при первом запуске.
        </p>
        <Button asChild variant="outline">
          <Link to="/master/login">Ко входу</Link>
        </Button>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-md space-y-6">
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          FOX_LASHES
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">
          Первый запуск
        </h1>
        <p className="text-muted-foreground">
          Придумайте пароль мастера. Он сохранится на сервере, и дальше вы
          будете входить только с ним.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4 rounded-2xl border bg-card p-6"
        noValidate
      >
        <label className="space-y-1.5 text-sm font-medium">
          <span>Пароль</span>
          <input
            {...register('password')}
            type="password"
            autoComplete="new-password"
            className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
          {errors.password && (
            <span className="block text-xs text-destructive">
              {errors.password.message}
            </span>
          )}
        </label>

        <label className="space-y-1.5 text-sm font-medium">
          <span>Повторите пароль</span>
          <input
            {...register('confirm')}
            type="password"
            autoComplete="new-password"
            className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
          {errors.confirm && (
            <span className="block text-xs text-destructive">
              {errors.confirm.message}
            </span>
          )}
        </label>

        {errors.root && (
          <p className="text-sm text-destructive">{errors.root.message}</p>
        )}

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Сохраняем…' : 'Сохранить пароль и войти'}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Пароль уже есть?{' '}
        <Link
          to="/master/login"
          className="text-primary underline-offset-4 hover:underline"
        >
          Войти
        </Link>
      </p>
    </section>
  )
}
