import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'
import { getDb } from '@locagest/db'
import { settings } from '@locagest/db/schema'
import { eq } from 'drizzle-orm'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 16
const TAG_LENGTH = 16

function getEncryptionKey(): Buffer {
  const secret = process.env.APP_SECRET
  if (!secret) throw new Error('APP_SECRET environment variable is required')
  return scryptSync(secret, 'locagest-salt', 32)
}

export function encryptValue(plainText: string): string {
  const key = getEncryptionKey()
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, key, iv)
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return Buffer.concat([iv, tag, encrypted]).toString('base64')
}

export function decryptValue(encoded: string): string {
  const key = getEncryptionKey()
  const buffer = Buffer.from(encoded, 'base64')
  const iv = buffer.subarray(0, IV_LENGTH)
  const tag = buffer.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH)
  const encrypted = buffer.subarray(IV_LENGTH + TAG_LENGTH)
  const decipher = createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(tag)
  return decipher.update(encrypted) + decipher.final('utf8')
}

const SECRET_KEY_PREFIXES = ['api_key', 'secret', 'password', 'token', 'smtp_pass']

function isSecretKey(key: string): boolean {
  return SECRET_KEY_PREFIXES.some((prefix) => key.includes(prefix))
}

export async function getSetting(key: string): Promise<string | null> {
  const db = getDb()
  const [row] = await db.select().from(settings).where(eq(settings.key, key)).limit(1)
  if (!row) return null
  if (isSecretKey(key)) {
    try {
      return decryptValue(row.value)
    } catch {
      return row.value
    }
  }
  return row.value
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = getDb()
  const now = new Date()
  const storedValue = isSecretKey(key) ? encryptValue(value) : value

  await db
    .insert(settings)
    .values({ key, value: storedValue, updatedAt: now })
    .onConflictDoUpdate({ target: settings.key, set: { value: storedValue, updatedAt: now } })
}

export async function getAllSettings(): Promise<Record<string, string>> {
  const db = getDb()
  const rows = await db.select().from(settings)
  const result: Record<string, string> = {}
  for (const row of rows) {
    if (isSecretKey(row.key)) {
      try {
        result[row.key] = decryptValue(row.value)
      } catch {
        result[row.key] = '••••••••'
      }
    } else {
      result[row.key] = row.value
    }
  }
  return result
}

export async function getSettingWithMetadata(
  key: string,
): Promise<{ key: string; value: string; isSecret: boolean } | null> {
  const db = getDb()
  const [row] = await db.select().from(settings).where(eq(settings.key, key)).limit(1)
  if (!row) return null
  const secret = isSecretKey(key)
  return {
    key,
    value: secret ? '••••••••' : row.value,
    isSecret: secret,
  }
}
