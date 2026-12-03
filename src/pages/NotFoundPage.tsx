import { Link } from 'react-router-dom'
import { PagePlaceholder } from '@/components/PagePlaceholder'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <PagePlaceholder
      title="Страница не найдена"
      description="Проверьте адрес или вернитесь в каталог услуг."
    >
      <Button asChild>
        <Link to="/">В каталог</Link>
      </Button>
    </PagePlaceholder>
  )
}
