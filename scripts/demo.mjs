import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')
const certPath = path.join(root, 'certs', 'local-cert.pem')
const keyPath = path.join(root, 'certs', 'local-key.pem')
const useHttps = existsSync(certPath) && existsSync(keyPath)
const protocol = useHttps ? 'https' : 'http'

const apps = [
  {
    title: 'Клиентское приложение',
    mode: 'production',
    port: 4173,
    path: '/',
  },
  {
    title: 'Приложение мастера',
    mode: 'master',
    port: 4174,
    path: '/master',
  },
]

function localAddress() {
  for (const addresses of Object.values(networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family === 'IPv4' && !address.internal) {
        return address.address
      }
    }
  }

  return null
}

const children = apps.map((app) => {
  const child = spawn(
    process.execPath,
    [
      viteBin,
      'preview',
      '--mode',
      app.mode,
      '--host',
      '0.0.0.0',
      '--port',
      String(app.port),
    ],
    {
      cwd: root,
      stdio: 'inherit',
      env: useHttps ? { ...process.env, HTTPS: '1' } : process.env,
    },
  )

  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`${app.title}: процесс завершился с кодом ${code}`)
    }
  })

  return child
})

const lan = localAddress()

console.log(`\nДемонстрация запущена (${protocol.toUpperCase()}):`)
for (const app of apps) {
  console.log(`  ${app.title}`)
  console.log(`    локально: ${protocol}://localhost:${app.port}${app.path}`)
  if (lan) {
    console.log(`    в сети:   ${protocol}://${lan}:${app.port}${app.path}`)
  }
}
if (useHttps) {
  console.log(
    '\nДля телефонов установите корневой сертификат: certs/rootCA.cer',
  )
}
console.log('\nAPI должен быть запущен отдельно: npm run dev:server')
console.log('Остановить: Ctrl+C\n')

function shutdown() {
  for (const child of children) {
    child.kill()
  }
}

process.on('SIGINT', () => {
  shutdown()
  process.exit(0)
})
process.on('SIGTERM', () => {
  shutdown()
  process.exit(0)
})
process.on('exit', shutdown)
