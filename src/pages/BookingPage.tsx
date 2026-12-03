import { useParams } from 'react-router-dom'
import { PagePlaceholder } from '@/components/PagePlaceholder'

export function BookingPage() {
  const { slug } = useParams<{ slug: string }>()

  return (
    <PagePlaceholder
      title="Форма заявки"
      description={`Запись на услугу «${slug ?? '—'}»: дата, комментарий, имя и контакт. Форма будет собрана на React Hook Form + Zod.`}
    />
  )
}
