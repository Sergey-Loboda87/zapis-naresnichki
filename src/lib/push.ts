export interface BrowserPushSubscription {
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
}

export function isPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

export function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

export function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function base64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const normalized = (base64 + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/')
  const raw = window.atob(normalized)

  return Uint8Array.from(raw, (char) => char.charCodeAt(0))
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  message: string,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), timeoutMs)

    promise.then(
      (value) => {
        window.clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        window.clearTimeout(timer)
        reject(error)
      },
    )
  })
}

export async function getPushRegistration() {
  if (!('serviceWorker' in navigator)) return null

  const existing = await navigator.serviceWorker.getRegistration()
  if (existing) return existing

  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), 4000)
    }),
  ])
}

export async function getPushSubscription(): Promise<BrowserPushSubscription | null> {
  const registration = await getPushRegistration()
  if (!registration) return null

  const subscription = await registration.pushManager.getSubscription()
  if (!subscription) return null

  const json = subscription.toJSON()
  const p256dh = json.keys?.p256dh
  const auth = json.keys?.auth

  if (!json.endpoint || !p256dh || !auth) return null

  return {
    endpoint: json.endpoint,
    keys: { p256dh, auth },
  }
}

export async function subscribeBrowserPush(
  publicKey: string,
): Promise<BrowserPushSubscription> {
  if (!isPushSupported()) {
    throw new Error('Браузер не поддерживает push-уведомления')
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission()

  if (permission !== 'granted') {
    throw new Error(
      'Разрешение на уведомления не выдано — включите его в настройках браузера',
    )
  }

  const registration = await getPushRegistration()

  if (!registration) {
    throw new Error(
      'Уведомления доступны после установки приложения или загрузки production-сборки',
    )
  }

  const existing = await registration.pushManager.getSubscription()
  const subscription =
    existing ??
    (await withTimeout(
      registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64ToUint8Array(publicKey),
      }),
      8000,
      'Браузер не смог подписаться на уведомления. Проверьте разрешения и попробуйте ещё раз.',
    ))

  const json = subscription.toJSON()
  const p256dh = json.keys?.p256dh
  const auth = json.keys?.auth

  if (!json.endpoint || !p256dh || !auth) {
    throw new Error('Не удалось получить подписку на уведомления')
  }

  return {
    endpoint: json.endpoint,
    keys: { p256dh, auth },
  }
}
