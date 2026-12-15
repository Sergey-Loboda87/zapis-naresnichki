import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA, type ManifestOptions } from 'vite-plugin-pwa'

const localCertPath = fileURLToPath(
  new URL('./certs/local-cert.pem', import.meta.url),
)
const localKeyPath = fileURLToPath(
  new URL('./certs/local-key.pem', import.meta.url),
)

function localHttps() {
  if (
    process.env.HTTPS !== '1' ||
    !existsSync(localCertPath) ||
    !existsSync(localKeyPath)
  ) {
    return undefined
  }

  return {
    cert: readFileSync(localCertPath),
    key: readFileSync(localKeyPath),
  }
}

const clientManifest: Partial<ManifestOptions> = {
  id: '/',
  name: 'FOX_LASHES — запись на наращивание ресниц',
  short_name: 'FOX_LASHES',
  description:
    'Каталог услуг, свободные слоты и запись на наращивание ресниц онлайн.',
  lang: 'ru',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#f9f5ef',
  theme_color: '#8a5a34',
  icons: [
    {
      src: '/icons/pwa-192x192.png',
      sizes: '192x192',
      type: 'image/png',
    },
    {
      src: '/icons/pwa-512x512.png',
      sizes: '512x512',
      type: 'image/png',
    },
    {
      src: '/icons/maskable-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
}

const masterManifest: Partial<ManifestOptions> = {
  ...clientManifest,
  id: '/master',
  name: 'FOX_LASHES — панель мастера',
  short_name: 'FOX Мастер',
  description: 'Заявки, переписка, календарь занятости и свободные слоты.',
  start_url: '/master',
  icons: [
    {
      src: '/icons/master-192x192.png',
      sizes: '192x192',
      type: 'image/png',
    },
    {
      src: '/icons/master-512x512.png',
      sizes: '512x512',
      type: 'image/png',
    },
    {
      src: '/icons/master-maskable-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
}

function masterApp(): Plugin {
  return {
    name: 'foxlashes-master-app',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html
          .replace(
            '<title>FOX_LASHES — запись на наращивание ресниц</title>',
            '<title>FOX_LASHES — панель мастера</title>',
          )
          .replace('content="FOX_LASHES"', 'content="FOX Мастер"')
          .replace(
            'href="/icons/apple-touch-icon.png"',
            'href="/icons/master-apple-touch-icon.png"',
          )
          .replace(
            'content="Запись на наращивание ресниц: каталог услуг, свободные окна и заявка онлайн."',
            'content="Панель мастера: заявки, переписка, календарь занятости и свободные слоты."',
          )
          .replace('/src/main.tsx', '/src/main-master.tsx')
      },
    },
  }
}

export default defineConfig(({ mode }) => {
  const isMaster = mode === 'master'
  const https = localHttps()

  return {
    plugins: [
      react(),
      tailwindcss(),
      isMaster ? masterApp() : null,
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'icons/*.png'],
        manifest: isMaster ? masterManifest : clientManifest,
        workbox: {
          importScripts: ['push-sw.js'],
          globPatterns: [
            '**/*.{js,css,html,svg,png,jpg,jpeg,webp,ico,woff2}',
          ],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
          runtimeCaching: isMaster
            ? []
            : [
                {
                  urlPattern: /\/api\/services(?:\/[^/]*)?$/,
                  handler: 'NetworkFirst',
                  options: {
                    cacheName: 'api-services',
                    networkTimeoutSeconds: 3,
                    expiration: {
                      maxEntries: 20,
                      maxAgeSeconds: 7 * 24 * 60 * 60,
                    },
                    cacheableResponse: { statuses: [0, 200] },
                  },
                },
                {
                  urlPattern: /\/images\/.*\.(?:png|jpe?g|webp|svg)$/i,
                  handler: 'CacheFirst',
                  options: {
                    cacheName: 'service-images',
                    expiration: {
                      maxEntries: 80,
                      maxAgeSeconds: 30 * 24 * 60 * 60,
                    },
                    cacheableResponse: { statuses: [0, 200] },
                  },
                },
                {
                  urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                  handler: 'StaleWhileRevalidate',
                  options: { cacheName: 'google-fonts-stylesheets' },
                },
                {
                  urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
                  handler: 'CacheFirst',
                  options: {
                    cacheName: 'google-fonts-webfonts',
                    expiration: {
                      maxEntries: 20,
                      maxAgeSeconds: 365 * 24 * 60 * 60,
                    },
                    cacheableResponse: { statuses: [0, 200] },
                  },
                },
              ],
        },
      }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      outDir: isMaster ? 'dist-master' : 'dist',
    },
    server: {
      https,
      port: isMaster ? 5174 : 5173,
      proxy: {
        '/api': 'http://localhost:3001',
      },
    },
    preview: {
      https,
      port: isMaster ? 4174 : 4173,
      proxy: {
        '/api': 'http://localhost:3001',
      },
    },
  }
})
