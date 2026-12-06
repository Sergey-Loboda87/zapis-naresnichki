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
  createdAt: string
}

export type MessageAuthor = 'CLIENT' | 'MASTER'

export interface RequestMessage {
  id: string
  author: MessageAuthor
  text: string
  proposedDate: string | null
  proposedStartTime: string | null
  proposedEndTime: string | null
  acceptedAt: string | null
  createdAt: string
}

export interface RequestSummary {
  publicToken: string
  clientName: string
  desiredDate: string
  desiredTime: string | null
  comment: string | null
  status: RequestStatus
  createdAt: string
  service: ServiceBrief
  slots: RequestSlot[]
  messages: RequestMessage[]
}

export interface MasterRequest {
  id: string
  clientName: string
  contact: string
  desiredDate: string
  desiredTime: string | null
  comment: string | null
  status: RequestStatus
  createdAt: string
  service: ServiceBrief
  lastMessage?: {
    author: MessageAuthor
    text: string
    createdAt: string
  } | null
}

export interface MasterRequestUpdate {
  id: string
  status: RequestStatus
  updatedAt: string
}

export interface MasterRequestDetail extends MasterRequest {
  slots: RequestSlot[]
  messages: RequestMessage[]
}
