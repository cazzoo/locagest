import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { getDb } from '@locagest/db'
import { documents } from '@locagest/db/schema'
import { and, desc, eq, lt, sql } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'

const UPLOAD_DIR = resolve(process.cwd(), 'data', 'uploads')

async function ensureUploadDir(): Promise<void> {
  await mkdir(UPLOAD_DIR, { recursive: true })
}

export async function uploadDocument(
  file: { name: string; size: number; type: string; data: ArrayBuffer },
  meta: {
    entityType: string
    entityId: string
    category: string
    label: string
    expiryDate?: Date | null
    notes?: string
    status?: string
  },
) {
  await ensureUploadDir()
  const db = getDb()
  const id = generateId()
  const now = new Date()

  const ext = file.name.includes('.') ? `.${file.name.split('.').pop()}` : ''
  const storedName = `${id}${ext}`
  const filePath = resolve(UPLOAD_DIR, storedName)

  await writeFile(filePath, Buffer.from(file.data))

  await db.insert(documents).values({
    id,
    entityType: meta.entityType as 'tenant' | 'property' | 'lease' | 'owner',
    entityId: meta.entityId,
    category: meta.category,
    label: meta.label,
    filePath: storedName,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
    expiryDate: meta.expiryDate ?? null,
    status: (meta.status ?? 'valid') as 'valid' | 'expired' | 'pending' | 'requested',
    requestedAt: meta.status === 'requested' ? now : null,
    receivedAt: null,
    notes: meta.notes || null,
    createdAt: now,
    updatedAt: now,
  })

  return getDocument(id)
}

export async function listDocuments(filters?: {
  entityType?: string
  entityId?: string
  status?: string
  category?: string
}) {
  const db = getDb()
  const conditions = []
  if (filters?.entityType)
    conditions.push(
      eq(documents.entityType, filters.entityType as 'tenant' | 'property' | 'lease' | 'owner'),
    )
  if (filters?.entityId) conditions.push(eq(documents.entityId, filters.entityId))
  if (filters?.status)
    conditions.push(
      eq(documents.status, filters.status as 'valid' | 'expired' | 'pending' | 'requested'),
    )
  if (filters?.category) conditions.push(eq(documents.category, filters.category))

  if (conditions.length > 0) {
    return db
      .select()
      .from(documents)
      .where(and(...conditions))
      .orderBy(desc(documents.createdAt))
  }
  return db.select().from(documents).orderBy(desc(documents.createdAt))
}

export async function getDocument(id: string) {
  const db = getDb()
  const [doc] = await db.select().from(documents).where(eq(documents.id, id)).limit(1)
  return doc ?? null
}

export async function updateDocument(
  id: string,
  input: {
    label?: string
    category?: string
    expiryDate?: Date | null
    status?: string
    notes?: string
  },
) {
  const db = getDb()
  const now = new Date()

  const updates: Record<string, unknown> = { updatedAt: now }
  if (input.label) updates.label = input.label
  if (input.category) updates.category = input.category
  if (input.expiryDate !== undefined) updates.expiryDate = input.expiryDate ?? null
  if (input.status) updates.status = input.status
  if (input.notes !== undefined) updates.notes = input.notes || null

  if (input.status === 'valid') {
    updates.receivedAt = now
  }

  await db.update(documents).set(updates).where(eq(documents.id, id))
  return getDocument(id)
}

export async function requestDocument(input: {
  entityType: string
  entityId: string
  category: string
  label: string
  notes?: string
}) {
  const db = getDb()
  const id = generateId()
  const now = new Date()

  await db.insert(documents).values({
    id,
    entityType: input.entityType as 'tenant' | 'property' | 'lease' | 'owner',
    entityId: input.entityId,
    category: input.category,
    label: input.label,
    filePath: '',
    fileName: '',
    fileSize: 0,
    mimeType: '',
    expiryDate: null,
    status: 'requested',
    requestedAt: now,
    receivedAt: null,
    notes: input.notes || null,
    createdAt: now,
    updatedAt: now,
  })

  return getDocument(id)
}

export async function detectExpiringDocuments(daysAhead = 30) {
  const db = getDb()
  const threshold = new Date()
  threshold.setDate(threshold.getDate() + daysAhead)

  const expiring = await db
    .select()
    .from(documents)
    .where(
      and(
        sql`${documents.expiryDate} IS NOT NULL`,
        lt(documents.expiryDate, threshold),
        eq(documents.status, 'valid'),
      ),
    )

  const updated = []
  const now = new Date()
  for (const doc of expiring) {
    if (doc.expiryDate && doc.expiryDate < now) {
      const result = await updateDocument(doc.id, { status: 'expired' })
      if (result) updated.push(result)
    } else {
      updated.push(doc)
    }
  }

  return updated
}

export async function getRequiredDocumentsChecklist(tenantId: string) {
  const db = getDb()
  const requiredCategories = [
    'id_card',
    'proof_of_income',
    'tax_notice',
    'employer_certificate',
    'rental_insurance',
    'guarantor_id',
  ]

  const tenantDocs = await db
    .select()
    .from(documents)
    .where(and(eq(documents.entityType, 'tenant'), eq(documents.entityId, tenantId)))

  const docMap = new Map(tenantDocs.map((d) => [d.category, d]))

  return requiredCategories.map((cat) => ({
    category: cat,
    document: docMap.get(cat) ?? null,
    provided: docMap.has(cat),
  }))
}

export function getDocumentFilePath(storedName: string): string {
  return resolve(UPLOAD_DIR, storedName)
}

export async function autoRenewExpiringDocuments(): Promise<number> {
  const db = getDb()
  const now = new Date()

  const expired = await db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.status, 'expired'),
        sql`${documents.expiryDate} IS NOT NULL`,
        lt(documents.expiryDate, now),
      ),
    )

  let count = 0
  for (const doc of expired) {
    const renewCategories = [
      'dpe',
      'gaz',
      'electricite',
      'ernt',
      'plomb',
      'amiante',
      'insurance',
      'rental_insurance',
    ]
    if (!renewCategories.includes(doc.category)) continue

    const existing = await db
      .select()
      .from(documents)
      .where(
        and(
          eq(documents.entityType, doc.entityType),
          eq(documents.entityId, doc.entityId),
          eq(documents.category, doc.category),
          eq(documents.status, 'pending'),
        ),
      )
      .limit(1)

    if (existing.length > 0) continue

    await requestDocument({
      entityType: doc.entityType,
      entityId: doc.entityId,
      category: doc.category,
      label: `Renouvellement — ${doc.label}`,
      notes: `Généré automatiquement suite à l'expiration du document ${doc.id} le ${doc.expiryDate?.toLocaleDateString('fr-FR') ?? 'N/A'}.`,
    })
    count++
  }

  return count
}

export async function deleteDocument(id: string) {
  const db = getDb()
  const doc = await getDocument(id)
  if (doc?.filePath) {
    const { unlink } = await import('node:fs/promises')
    await unlink(resolve(UPLOAD_DIR, doc.filePath)).catch(() => {
      // File may already be deleted — acceptable silent catch for cleanup
    })
  }
  await db.delete(documents).where(eq(documents.id, id))
}
