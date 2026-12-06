export const STANDARD_SLOT_STARTS = ['09:00', '11:30', '14:30', '18:00']

export function addMinutesToTime(value: string, minutes: number) {
  const [hours, mins] = value.split(':').map(Number)
  const total = hours * 60 + mins + minutes

  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(
    total % 60,
  ).padStart(2, '0')}`
}
