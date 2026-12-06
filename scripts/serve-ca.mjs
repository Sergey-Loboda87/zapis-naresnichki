import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'

const certPath = fileURLToPath(new URL('../certs/rootCA.cer', import.meta.url))
const port = 4180

if (!existsSync(certPath)) {
  console.error('certs/rootCA.cer не найден. Сначала настройте mkcert.')
  process.exit(1)
}

const cert = readFileSync(certPath)
const fingerprint = createHash('sha256')
  .update(cert)
  .digest('hex')
  .match(/.{2}/g)
  ?.join(':')
  .toUpperCase()

const page = `<!doctype html>
<html lang="ru">
<head><meta charset="utf-8"><title>FOX_LASHES — локальный сертификат</title></head>
<body style="font-family: sans-serif; max-width: 40rem; margin: 3rem auto; padding: 0 1rem">
<h1>Локальный корневой сертификат</h1>
<p><a href="/rootCA.cer">Скачать rootCA.cer</a></p>
<p>SHA-256: <code>${fingerprint}</code></p>
<p>Установите сертификат как доверенный корневой CA, затем откройте
приложения по HTTPS.</p>
</body>
</html>`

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

const server = createServer((request, response) => {
  if (request.url?.startsWith('/rootCA.cer')) {
    response.writeHead(200, {
      'Content-Type': 'application/x-x509-ca-cert',
      'Content-Disposition':
        'attachment; filename="FOX_LASHES-local-CA.cer"',
      'Content-Length': cert.length,
    })
    response.end(cert)
    return
  }

  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  response.end(page)
})

server.listen(port, '0.0.0.0', () => {
  const lan = localAddress()
  console.log('Сертификат доступен:')
  console.log(`  http://localhost:${port}/rootCA.cer`)
  if (lan) {
    console.log(`  http://${lan}:${port}/rootCA.cer`)
  }
  console.log(`  SHA-256: ${fingerprint}`)
})
