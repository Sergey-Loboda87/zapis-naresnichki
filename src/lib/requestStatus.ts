import type { RequestStatus } from '@/types/request'

export const requestStatusList: RequestStatus[] = [
  'NEW',
  'IN_PROGRESS',
  'SLOTS_PROPOSED',
  'CONFIRMED',
  'CANCELLED',
]

export const requestStatusLabels: Record<RequestStatus, string> = {
  NEW: 'Новая',
  IN_PROGRESS: 'В обработке',
  SLOTS_PROPOSED: 'Слоты предложены',
  CONFIRMED: 'Подтверждена',
  CANCELLED: 'Отменена',
}

export const requestStatusBadgeClass: Record<RequestStatus, string> = {
  NEW: 'bg-accent text-accent-foreground',
  IN_PROGRESS: 'bg-secondary text-secondary-foreground',
  SLOTS_PROPOSED: 'bg-primary/10 text-primary',
  CONFIRMED: 'bg-primary text-primary-foreground',
  CANCELLED: 'bg-destructive/10 text-destructive',
}
