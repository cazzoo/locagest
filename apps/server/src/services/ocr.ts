import { getDb } from '@locagest/db'
import { documents } from '@locagest/db/schema'
import { eq } from 'drizzle-orm'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

export async function extractTextFromDocument(
  docId: string,
): Promise<{ text: string; error: string | null }> {
  const db = getDb()
  const [doc] = await db.select().from(documents).where(eq(documents.id, docId)).limit(1)
  if (!doc) {
    return { text: '', error: 'Document introuvable' }
  }

  try {
    const { createWorker } = await import('tesseract.js')
    const filePath = resolve(doc.filePath)
    const buffer = await readFile(filePath)

    const worker = await createWorker('fra')
    const result = await worker.recognize(buffer)
    await worker.terminate()

    const text = result.data.text.trim()

    if (text.length > 0) {
      await db
        .update(documents)
        .set({ textContent: text.slice(0, 50000), updatedAt: new Date() })
        .where(eq(documents.id, docId))
    }

    return { text, error: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur OCR inconnue'
    return { text: '', error: message }
  }
}

export async function searchTextContent(query: string): Promise<
  Array<{
    id: string
    label: string
    category: string
    entityType: string
    entityId: string
    snippet: string
  }>
> {
  const db = getDb()
  const allDocs = await db
    .select({
      id: documents.id,
      label: documents.label,
      category: documents.category,
      entityType: documents.entityType,
      entityId: documents.entityId,
      textContent: documents.textContent,
    })
    .from(documents)

  const lowerQuery = query.toLowerCase()
  const results: Array<{
    id: string
    label: string
    category: string
    entityType: string
    entityId: string
    snippet: string
  }> = []

  for (const doc of allDocs) {
    if (!doc.textContent) continue
    const idx = doc.textContent.toLowerCase().indexOf(lowerQuery)
    if (idx >= 0) {
      const start = Math.max(0, idx - 50)
      const end = Math.min(doc.textContent.length, idx + query.length + 50)
      const snippet = (start > 0 ? '...' : '') + doc.textContent.slice(start, end) + (end < doc.textContent.length ? '...' : '')
      results.push({
        id: doc.id,
        label: doc.label,
        category: doc.category,
        entityType: doc.entityType,
        entityId: doc.entityId,
        snippet,
      })
    }
  }

  return results.slice(0, 20)
}

export async function updateTextContent(
  docId: string,
  text: string,
): Promise<{ ok: boolean }> {
  const db = getDb()
  await db
    .update(documents)
    .set({ textContent: text.slice(0, 50000), updatedAt: new Date() })
    .where(eq(documents.id, docId))
  return { ok: true }
}
