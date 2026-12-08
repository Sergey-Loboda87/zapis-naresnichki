import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { getErrorMessage, setMasterToken } from '@/api/client'
import { fetchMasterStatus, loginMaster } from '@/api/requests'
import { Button } from '@/components/ui/button'

const loginSchema = z.object({
  password: z.string().min(1, 'Введите пароль'),
})

type LoginValues = z.infer<typeof loginSchema>

export function MasterLoginPage() {
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { password: '' },
  })

  useEffect(() => {
    let cancelled = false

    fetchMasterStatus()
      .then(({ initialized }) => {
        if (!cancelled && !initialized) {
          navigate('/master/setup', { replace: true })
        }
      })
      .catch(() => undefined)

    return () => {
      cancelled = true
    }
  }, [navigate])

  async function onSubmit(values: LoginValues) {
    try {
      const { token } = await loginMaster(values.password)
      setMasterToken(token)
      navigate('/master', { replace: true })
    } catch (reason) {
      setError('root', { message: getErrorMessage(reason) })
    }
  }

  return (
    <section className="mx-auto max-w-md space-y-6">
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          FOX_LASHES
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">
          Вход мастера
        </h1>
        <p className="text-muted-foreground">
          Панель заявок и календаря доступна по паролю.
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
            autoComplete="current-password"
            className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
          {errors.password && (
            <span className="block text-xs text-destructive">
              {errors.password.message}
            </span>
          )}
        </label>

        {errors.root && (
          <p className="text-sm text-destructive">{errors.root.message}</p>
        )}

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Входим…' : 'Войти'}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Первый запуск?{' '}
        <Link
          to="/master/setup"
          className="text-primary underline-offset-4 hover:underline"
        >
          Задать пароль
        </Link>
      </p>
    </section>
  )
}
