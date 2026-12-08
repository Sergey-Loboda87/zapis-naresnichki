import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  type ScryptOptions,
} from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: string,
  keylen: number,
  options: ScryptOptions,
) => Promise<Buffer>

const KEY_LENGTH = 64
const SCRYPT_OPTIONS: ScryptOptions = { N: 16384, r: 8, p: 1 }

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('base64')
  const derivedKey = await scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS)

  return [
    'scrypt',
    SCRYPT_OPTIONS.N,
    SCRYPT_OPTIONS.r,
    SCRYPT_OPTIONS.p,
    salt,
    derivedKey.toString('base64'),
  ].join('$')
}

export async function verifyPassword(password: string, stored: string) {
  const [scheme, n, r, p, salt, hash] = stored.split('$')

  if (scheme !== 'scrypt' || !n || !r || !p || !salt || !hash) {
    return false
  }

  const derivedKey = await scrypt(password, salt, KEY_LENGTH, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  })
  const storedKey = Buffer.from(hash, 'base64')

  return (
    derivedKey.length === storedKey.length &&
    timingSafeEqual(derivedKey, storedKey)
  )
}
