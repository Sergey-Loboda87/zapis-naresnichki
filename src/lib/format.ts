const priceFormatter = new Intl.NumberFormat('ru-RU')

export function formatPrice(price: number) {
  return `${priceFormatter.format(price)} ₽`
}

export function formatTimeRange(startTime: string, endTime: string) {
  return `${startTime}–${endTime}`
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours > 0 ? `${hours} ч` : '', rest > 0 ? `${rest} мин` : '']
    .filter(Boolean)
    .join(' ')
}
