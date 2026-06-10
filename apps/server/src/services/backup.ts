import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { resolve } from 'node:path'
import { createGzip, createUnzip } from 'node:zlib'
import { getMonorepoRoot } from '@locagest/db'
import { getSetting } from './settings.ts'

function getDataDir(): string {
  return resolve(getMonorepoRoot(), 'data')
}

function getBackupsDir(): string {
  const dir = resolve(getDataDir(), 'backups')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

export interface BackupInfo {
  filename: string
  size: number
  createdAt: string
}

export async function createBackup(): Promise<{ filename: string; size: number }> {
  const backupsDir = getBackupsDir()
  const dataDir = getDataDir()
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const filename = `locagest-backup-${timestamp}.json.gz`
  const filePath = resolve(backupsDir, filename)

  const dbPath = resolve(dataDir, 'locagest.db')
  const uploadsDir = resolve(dataDir, 'uploads')

  const manifest: {
    version: number
    createdAt: string
    appSecret: string
    db: string
    uploads: Record<string, string>
  } = {
    version: 1,
    createdAt: new Date().toISOString(),
    appSecret: await getSetting('APP_SECRET').then((v) => v ?? ''),
    db: '',
    uploads: {},
  }

  if (existsSync(dbPath)) {
    const dbBase64 = readFileSync(dbPath).toString('base64')
    manifest.db = dbBase64
  }

  if (existsSync(uploadsDir)) {
    const walkDir = (dir: string, base: string): void => {
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry)
        const entryStat = statSync(full)
        if (entryStat.isDirectory()) {
          walkDir(full, `${base}/${entry}`)
        } else {
          const content = readFileSync(full).toString('base64')
          manifest.uploads[`${base}/${entry}`] = content
        }
      }
    }
    const { readdirSync } = await import('node:fs')
    const { join } = await import('node:path')
    walkDir(uploadsDir, 'uploads')
  }

  const json = JSON.stringify(manifest)
  const gzip = createGzip()
  const output = createWriteStream(filePath)

  return new Promise((resolvePromise, reject) => {
    output.on('finish', () => {
      const size = statSync(filePath).size
      resolvePromise({ filename, size })
    })
    output.on('error', reject)
    gzip.pipe(output)
    gzip.write(json)
    gzip.end()
  })
}

export async function listBackups(): Promise<BackupInfo[]> {
  const backupsDir = getBackupsDir()
  if (!existsSync(backupsDir)) return []

  const { readdirSync } = await import('node:fs')
  return readdirSync(backupsDir)
    .filter((f) => f.endsWith('.json.gz'))
    .map((f) => {
      const entryStat = statSync(resolve(backupsDir, f))
      return {
        filename: f,
        size: entryStat.size,
        createdAt: entryStat.mtime.toISOString(),
      }
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function getBackupPath(filename: string): Promise<string | null> {
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, '')
  const filePath = resolve(getBackupsDir(), safe)
  if (!existsSync(filePath)) return null
  return filePath
}

export async function deleteBackup(filename: string): Promise<boolean> {
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, '')
  const filePath = resolve(getBackupsDir(), safe)
  if (!existsSync(filePath)) return false
  unlinkSync(filePath)
  return true
}

export async function restoreBackup(filename: string): Promise<{ ok: boolean; error?: string }> {
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, '')
  const filePath = resolve(getBackupsDir(), safe)
  if (!existsSync(filePath)) return { ok: false, error: 'Fichier de sauvegarde introuvable' }

  try {
    const compressed = readFileSync(filePath)
    const json = await new Promise<string>((res, rej) => {
      const unzip = createUnzip()
      const chunks: Buffer[] = []
      unzip.on('data', (chunk: Buffer) => chunks.push(chunk))
      unzip.on('end', () => res(Buffer.concat(chunks).toString('utf8')))
      unzip.on('error', rej)
      unzip.write(compressed)
      unzip.end()
    })

    const manifest = JSON.parse(json) as {
      version: number
      db: string
      uploads: Record<string, string>
    }

    const dataDir = getDataDir()

    if (manifest.db) {
      const dbPath = resolve(dataDir, 'locagest.db')
      writeFileSync(dbPath, Buffer.from(manifest.db, 'base64'))
    }

    if (manifest.uploads) {
      for (const [relPath, content] of Object.entries(manifest.uploads)) {
        const fullPath = resolve(dataDir, relPath)
        mkdirSync(resolve(fullPath, '..'), { recursive: true })
        writeFileSync(fullPath, Buffer.from(content, 'base64'))
      }
    }

    return { ok: true }
  } catch (err) {
    return { ok: false, error: (err as Error).message }
  }
}
