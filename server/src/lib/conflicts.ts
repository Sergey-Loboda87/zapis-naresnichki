export function isSlotConflictError(error: unknown) {
  if (!error || typeof error !== 'object') return false

  const code = (error as { code?: string }).code
  const message = error instanceof Error ? error.message : ''

  return (
    code === 'P2004' ||
    message.includes('request_slots_confirmed_no_overlap') ||
    message.includes('request_slots_confirmed_start_unique')
  )
}
