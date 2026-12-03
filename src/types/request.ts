export type RequestStatus =
  | 'NEW'
  | 'IN_PROGRESS'
  | 'SLOTS_PROPOSED'
  | 'CONFIRMED'
  | 'CANCELLED'

export interface ServiceBrief {
  slug: string
  title: string
  price: number
  durationMin: number
  photoUrl?: string | null
}

export type RequestSlotStatus = 'PROPOSED' | 'CONFIRMED'

export interface RequestSlot {
  id: string
  date: string
  startTime: string
  endTime: string
  status: RequestSlotStatus
}

export interface RequestSummary {
  publicToken: string
  clientName: string
  desiredDate: string
  comment: string | null
  status: RequestStatus
  createdAt: string
  service: ServiceBrief
  slots: RequestSlot[]
}

export interface MasterRequest {
  id: string
  clientName: string
  contact: string
  desiredDate: string
  comment: string | null
  status: RequestStatus
  createdAt: string
  service: ServiceBrief
}

export interface MasterRequestUpdate {
  id: string
  status: RequestStatus
  updatedAt: string
}

export interface MasterRequestDetail extends MasterRequest {
  slots: RequestSlot[]
}
