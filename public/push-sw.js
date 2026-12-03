self.addEventListener('push', (event) => {
  let payload = {
    title: 'FOX_LASHES',
    body: 'Новое уведомление',
    url: '/',
    tag: '',
  }

  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() }
    } catch {
      payload.body = event.data.text()
    }
  }

  const options = {
    body: payload.body,
    icon: '/icons/pwa-192x192.png',
    badge: '/icons/pwa-192x192.png',
    data: { url: payload.url },
  }

  if (payload.tag) {
    options.tag = payload.tag
  }

  event.waitUntil(self.registration.showNotification(payload.title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  const targetUrl = new URL(
    event.notification.data?.url || '/',
    self.location.origin,
  ).href

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      const existing = windows.find((client) => client.url === targetUrl)

      if (existing) {
        return existing.focus()
      }

      const opened = await self.clients.openWindow(targetUrl)
      return opened ? opened.focus() : undefined
    })(),
  )
})
