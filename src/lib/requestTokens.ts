const STORAGE_KEY = 'client_request_tokens'
const MAX_TOKENS = 50

function parseTokens(raw: string | null): string[] {
  if (!raw) return []

  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === 'string')
      : []
  } catch {
    return []
  }
}

export function getRequestTokens(): string[] {
  return parseTokens(localStorage.getItem(STORAGE_KEY))
}

export function addRequestToken(token: string) {
  const next = [
    token,
    ...getRequestTokens().filter((item) => item !== token),
  ].slice(0, MAX_TOKENS)

  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
}

export function removeRequestToken(token: string) {
  const next = getRequestTokens().filter((item) => item !== token)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
}
