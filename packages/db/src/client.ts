import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import * as schema from './schema.ts'

let db: ReturnType<typeof drizzle> | null = null

const __dirname = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = resolve(__dirname, '../../../')

function getMonorepoRoot(): string {
  return REPO_ROOT
}

export function getDb(): ReturnType<typeof drizzle> {
  if (!db) {
    return initDb()
  }
  return db
}

export function initDb(dbPath?: string): ReturnType<typeof drizzle> {
  const raw = dbPath ?? process.env.DATABASE_PATH ?? './data/locagest.db'
  const basePath = raw.startsWith('/') ? '' : getMonorepoRoot()
  const path = resolve(basePath, raw)
  const client = createClient({
    url: `file:${path}`,
  })
  db = drizzle(client, { schema })
  return db
}

export { getMonorepoRoot }
