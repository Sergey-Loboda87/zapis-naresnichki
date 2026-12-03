import { Link } from 'react-router-dom'
import { PagePlaceholder } from '@/components/PagePlaceholder'
import { Button } from '@/components/ui/button'

export function MasterDashboardPage() {
  return (
    <PagePlaceholder
      title="Панель мастера"
      description="Новые заявки, статусы и предложение свободных слотов. Доступ — после входа по паролю."
    >
      <Button asChild variant="outline">
        <Link to="/master/schedule">Календарь занятости</Link>
      </Button>
    </PagePlaceholder>
  )
}
