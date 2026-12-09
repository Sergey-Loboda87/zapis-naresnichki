export interface ClientProfile {
  name: string
  contact: string
}

const PROFILE_KEY = 'client_profile_v1'

export const PROFILE_CHANGED_EVENT = 'client-profile-changed'

export function getClientProfile(): ClientProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY)
    if (!raw) return null

    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null

    const item = parsed as Record<string, unknown>
    if (typeof item.name !== 'string' || typeof item.contact !== 'string') {
      return null
    }

    const name = item.name.trim()
    const contact = item.contact.trim()

    if (name.length < 2 || contact.length < 5) return null

    return { name, contact }
  } catch {
    return null
  }
}

export function saveClientProfile(profile: ClientProfile) {
  const name = profile.name.trim()
  const contact = profile.contact.trim()

  localStorage.setItem(PROFILE_KEY, JSON.stringify({ name, contact }))
  window.dispatchEvent(new Event(PROFILE_CHANGED_EVENT))
}

export function clearClientProfile() {
  localStorage.removeItem(PROFILE_KEY)
  window.dispatchEvent(new Event(PROFILE_CHANGED_EVENT))
}
