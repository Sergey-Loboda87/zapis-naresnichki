import { Link } from 'react-router-dom'
import { PagePlaceholder } from '@/components/PagePlaceholder'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <PagePlaceholder
      title="Страница не найдена"
      description="Проверьте адрес или вернитесь на главную страницу."
    >
      <Button asChild>
        <Link to="/">На главную</Link>
      </Button>
    </PagePlaceholder>
  )
}
