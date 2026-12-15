import { isNetworkError } from '@/api/client'
import { createRequest, type CreateRequestInput } from '@/api/requests'
import { addRequestToken } from './requestTokens'
import { syncClientPush } from '@/features/push/syncClientPush'

const QUEUE_KEY = 'pending_request_queue'
const MAX_QUEUE = 20

export const PENDING_REQUESTS_EVENT = 'pending-requests-changed'

export interface QueuedRequest extends CreateRequestInput {
  id: string
  queuedAt: string
}

function isQueuedRequest(value: unknown): value is QueuedRequest {
  if (!value || typeof value !== 'object') return false

  const item = value as Record<string, unknown>

  return (
    typeof item.id === 'string' &&
    typeof item.serviceSlug === 'string' &&
    typeof item.clientName === 'string' &&
    typeof item.contact === 'string' &&
    typeof item.desiredDate === 'string' &&
    typeof item.queuedAt === 'string'
  )
}

function readQueue(): QueuedRequest[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    if (!raw) return []

    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isQueuedRequest) : []
  } catch {
    return []
  }
}

function writeQueue(items: QueuedRequest[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items))
}

function notify() {
  window.dispatchEvent(new Event(PENDING_REQUESTS_EVENT))
}

function createId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function getPendingRequests(): QueuedRequest[] {
  return readQueue()
}

export function enqueueRequest(input: CreateRequestInput): QueuedRequest {
  const item: QueuedRequest = {
    id: createId(),
    queuedAt: new Date().toISOString(),
    ...input,
  }

  writeQueue([...readQueue(), item].slice(-MAX_QUEUE))
  notify()

  return item
}

export interface FlushQueueResult {
  sent: number
  discarded: number
  remaining: number
}

let flushPromise: Promise<FlushQueueResult> | null = null

export function flushPendingRequests() {
  if (!flushPromise) {
    flushPromise = runFlush().finally(() => {
      flushPromise = null
    })
  }

  return flushPromise
}

async function runFlush(): Promise<FlushQueueResult> {
  const initial = readQueue()

  if (!navigator.onLine) {
    return { sent: 0, discarded: 0, remaining: initial.length }
  }

  if (initial.length === 0) {
    return { sent: 0, discarded: 0, remaining: 0 }
  }

  let sent = 0
  let discarded = 0
  let remaining = initial

  while (remaining.length > 0) {
    const [item, ...rest] = remaining

    try {
      const result = await createRequest({
        serviceSlug: item.serviceSlug,
        clientName: item.clientName,
        contact: item.contact,
        desiredDate: item.desiredDate,
        desiredTime: item.desiredTime,
        comment: item.comment,
      })

      addRequestToken(result.token)
      void syncClientPush([result.token])
      sent += 1
      remaining = rest
      writeQueue(remaining)
    } catch (error) {
      if (isNetworkError(error)) break

      // Сервер отклонил заявку — повторять её бессмысленно.
      discarded += 1
      remaining = rest
      writeQueue(remaining)
    }
  }

  notify()

  return { sent, discarded, remaining: readQueue().length }
}
