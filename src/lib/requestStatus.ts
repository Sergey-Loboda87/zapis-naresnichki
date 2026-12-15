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
  NEW: 'bg-accent/80 text-accent-foreground ring-1 ring-inset ring-primary/15',
  IN_PROGRESS: 'bg-secondary text-secondary-foreground ring-1 ring-inset ring-border',
  SLOTS_PROPOSED: 'bg-primary/10 text-primary ring-1 ring-inset ring-primary/20',
  CONFIRMED:
    'bg-primary text-primary-foreground shadow-sm shadow-primary/20',
  CANCELLED: 'bg-destructive/10 text-destructive ring-1 ring-inset ring-destructive/20',
}
