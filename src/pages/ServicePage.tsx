import { useParams } from 'react-router-dom'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export function ServicePage() {
  const { slug } = useParams<{ slug: string }>()

  return (
    <PagePlaceholder
      title="Карточка услуги"
      description={`Служебный экран для услуги «${slug ?? '—'}»: описание, цена и кнопка «Записаться».`}
    />
  )
}
