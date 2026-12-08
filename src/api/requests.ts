import type {
  MasterRequest,
  MasterRequestUpdate,
  RequestStatus,
  RequestSummary,
} from '@/types/request'
import { api } from './client'

export interface CreateRequestInput {
  serviceSlug: string
  clientName: string
  contact: string
  desiredDate: string
  desiredTime?: string
  comment?: string
}

export async function createRequest(input: CreateRequestInput) {
  const { data } = await api.post<{ token: string; status: RequestStatus }>(
    '/requests',
    input,
  )
  return data
}

export async function fetchRequestByToken(token: string) {
  const { data } = await api.get<RequestSummary>(
    `/requests/${encodeURIComponent(token)}`,
  )
  return data
}

export async function fetchMasterStatus() {
  const { data } = await api.get<{ initialized: boolean }>('/master/status')
  return data
}

export async function setupMaster(password: string) {
  const { data } = await api.post<{ token: string }>('/master/setup', {
    password,
  })
  return data
}

export async function loginMaster(password: string) {
  const { data } = await api.post<{ token: string }>('/master/login', {
    password,
  })
  return data
}

export async function fetchMasterRequests() {
  const { data } = await api.get<MasterRequest[]>('/master/requests')
  return data
}

export async function deleteMasterRequest(id: string) {
  await api.delete(`/master/requests/${encodeURIComponent(id)}`)
}

export async function updateMasterRequestStatus(
  id: string,
  status: RequestStatus,
) {
  const { data } = await api.patch<MasterRequestUpdate>(
    `/master/requests/${encodeURIComponent(id)}/status`,
    { status },
  )
  return data
}

export async function confirmRequestSlot(token: string, slotId: string) {
  const { data } = await api.post<RequestSummary>(
    `/requests/${encodeURIComponent(token)}/confirm-slot`,
    { slotId },
  )
  return data
}

export async function cancelRequest(token: string, reason?: string) {
  const { data } = await api.post<RequestSummary>(
    `/requests/${encodeURIComponent(token)}/cancel`,
    { reason },
  )
  return data
}

export interface ClientMessageInput {
  text: string
  proposedDate?: string
  proposedStartTime?: string
}

export async function sendClientMessage(
  token: string,
  input: ClientMessageInput,
) {
  const { data } = await api.post<RequestSummary>(
    `/requests/${encodeURIComponent(token)}/messages`,
    input,
  )
  return data
}
