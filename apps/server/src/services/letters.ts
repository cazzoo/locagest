import { getDb } from '@locagest/db'
import { leases, letters, owners, properties, tenants } from '@locagest/db/schema'
import type { LetterType } from '@locagest/shared'
import { and, desc, eq, like, or, sql } from 'drizzle-orm'
import nodemailer from 'nodemailer'
import { generateId } from '../lib/utils.ts'
import { emailConfigSchema } from './notifications.ts'

export interface LetterWithDetails {
  letter: typeof letters.$inferSelect
  tenant: { id: string; firstName: string; lastName: string; email: string | null } | null
  lease: { id: string; leaseRef: string | null } | null
  property: { id: string; name: string } | null
  owner: { id: string; name: string } | null
}

export async function listLetters(filters?: {
  status?: string
  letterType?: string
  tenantId?: string
  leaseId?: string
  search?: string
}): Promise<LetterWithDetails[]> {
  const db = getDb()

  const conditions = []
  if (filters?.status) conditions.push(eq(letters.status, filters.status))
  if (filters?.letterType) conditions.push(eq(letters.letterType, filters.letterType))
  if (filters?.tenantId) conditions.push(eq(letters.tenantId, filters.tenantId))
  if (filters?.leaseId) conditions.push(eq(letters.leaseId, filters.leaseId))
  if (filters?.search) {
    conditions.push(
      or(
        like(letters.subject, `%${filters.search}%`),
        like(letters.content, `%${filters.search}%`),
      ),
    )
  }

  const rows = await db
    .select({
      letter: letters,
      tenant: {
        id: tenants.id,
        firstName: tenants.firstName,
        lastName: tenants.lastName,
        email: tenants.email,
      },
      lease: { id: leases.id, leaseRef: leases.leaseRef },
      property: { id: properties.id, name: properties.name },
      owner: { id: owners.id, name: owners.name },
    })
    .from(letters)
    .leftJoin(tenants, eq(letters.tenantId, tenants.id))
    .leftJoin(leases, eq(letters.leaseId, leases.id))
    .leftJoin(properties, eq(letters.propertyId, properties.id))
    .leftJoin(owners, eq(letters.ownerId, owners.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(letters.createdAt))

  return rows
}

export async function getLetter(id: string): Promise<LetterWithDetails | null> {
  const db = getDb()

  const [row] = await db
    .select({
      letter: letters,
      tenant: {
        id: tenants.id,
        firstName: tenants.firstName,
        lastName: tenants.lastName,
        email: tenants.email,
      },
      lease: { id: leases.id, leaseRef: leases.leaseRef },
      property: { id: properties.id, name: properties.name },
      owner: { id: owners.id, name: owners.name },
    })
    .from(letters)
    .leftJoin(tenants, eq(letters.tenantId, tenants.id))
    .leftJoin(leases, eq(letters.leaseId, leases.id))
    .leftJoin(properties, eq(letters.propertyId, properties.id))
    .leftJoin(owners, eq(letters.ownerId, owners.id))
    .where(eq(letters.id, id))
    .limit(1)

  return row ?? null
}

export async function createLetter(input: {
  letterType: LetterType
  subject: string
  content: string
  tenantId?: string
  leaseId?: string
  propertyId?: string
  ownerId?: string
  createdBy?: string
}): Promise<typeof letters.$inferSelect> {
  const db = getDb()
  const now = new Date()

  const [letter] = await db
    .insert(letters)
    .values({
      id: generateId(),
      letterType: input.letterType,
      subject: input.subject,
      content: input.content,
      status: 'draft',
      tenantId: input.tenantId ?? null,
      leaseId: input.leaseId ?? null,
      propertyId: input.propertyId ?? null,
      ownerId: input.ownerId ?? null,
      createdBy: input.createdBy ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .returning()

  return letter
}

export async function updateLetter(
  id: string,
  input: {
    subject?: string
    content?: string
    letterType?: LetterType
    tenantId?: string | null
    leaseId?: string | null
    propertyId?: string | null
    ownerId?: string | null
  },
): Promise<typeof letters.$inferSelect | null> {
  const db = getDb()
  const now = new Date()

  const [existing] = await db.select().from(letters).where(eq(letters.id, id)).limit(1)
  if (!existing || existing.status !== 'draft') return null

  const [updated] = await db
    .update(letters)
    .set({ ...input, updatedAt: now })
    .where(eq(letters.id, id))
    .returning()

  return updated ?? null
}

export async function deleteLetter(id: string): Promise<boolean> {
  const db = getDb()

  const [existing] = await db.select().from(letters).where(eq(letters.id, id)).limit(1)
  if (!existing || existing.status !== 'draft') return false

  await db.delete(letters).where(eq(letters.id, id))
  return true
}

export async function sendLetter(id: string): Promise<{ ok: boolean; error?: string }> {
  const db = getDb()
  const now = new Date()

  const [existing] = await db.select().from(letters).where(eq(letters.id, id)).limit(1)
  if (!existing) return { ok: false, error: 'Lettre introuvable' }
  if (existing.status === 'sent') return { ok: false, error: 'Lettre déjà envoyée' }

  if (!existing.tenantId)
    return {
      ok: false,
      error: 'Aucun locataire associé. Liez un locataire à cette lettre avant envoi.',
    }

  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, existing.tenantId)).limit(1)

  if (!tenant) return { ok: false, error: 'Locataire introuvable' }
  if (!tenant.email)
    return { ok: false, error: `Aucune adresse email pour ${tenant.firstName} ${tenant.lastName}` }

  const { getSetting } = await import('./settings.ts')
  const smtpConfigRaw = await getSetting('notification_email')
  if (!smtpConfigRaw)
    return {
      ok: false,
      error: 'SMTP non configuré. Configurez le canal email dans les paramètres de notification.',
    }

  let smtpConfig: Record<string, unknown>
  try {
    smtpConfig = JSON.parse(smtpConfigRaw) as Record<string, unknown>
  } catch {
    return { ok: false, error: 'Configuration SMTP invalide' }
  }

  const cfg = emailConfigSchema.safeParse(smtpConfig)
  if (!cfg.success) return { ok: false, error: 'Configuration SMTP invalide' }

  const { host, port, secure, user, pass, from: fromEmail } = cfg.data

  try {
    const transporter = nodemailer.createTransport({
      host,
      port: port ?? 587,
      secure: secure ?? false,
      auth: { user, pass },
    })

    await transporter.sendMail({
      from: `"LocaGest" <${fromEmail}>`,
      to: tenant.email,
      subject: existing.subject,
      text: existing.content,
    })

    await db
      .update(letters)
      .set({ status: 'sent', sentAt: now, sentTo: tenant.email, updatedAt: now })
      .where(eq(letters.id, id))

    return { ok: true }
  } catch (err) {
    return { ok: false, error: (err as Error).message }
  }
}

export async function acknowledgeLetter(id: string): Promise<typeof letters.$inferSelect | null> {
  const db = getDb()
  const now = new Date()

  const [updated] = await db
    .update(letters)
    .set({ status: 'acknowledged', acknowledgedAt: now, updatedAt: now })
    .where(and(eq(letters.id, id), eq(letters.status, 'sent')))
    .returning()

  return updated ?? null
}

export async function getLetterStats(): Promise<{
  total: number
  byStatus: Record<string, number>
  byType: Record<string, number>
}> {
  const db = getDb()

  const rows = await db
    .select({
      status: letters.status,
      letterType: letters.letterType,
      count: sql<number>`count(*)`,
    })
    .from(letters)
    .groupBy(letters.status, letters.letterType)

  const byStatus: Record<string, number> = {}
  const byType: Record<string, number> = {}
  let total = 0

  for (const row of rows) {
    byStatus[row.status ?? 'unknown'] = (byStatus[row.status ?? 'unknown'] ?? 0) + Number(row.count)
    byType[row.letterType ?? 'unknown'] =
      (byType[row.letterType ?? 'unknown'] ?? 0) + Number(row.count)
    total += Number(row.count)
  }

  return { total, byStatus, byType }
}
