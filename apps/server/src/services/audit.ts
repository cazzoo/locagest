import { getDb } from '@locagest/db'
import { auditLog } from '@locagest/db/schema'
import { and, desc, eq, gte, lte } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'activate'
  | 'terminate'
  | 'renew'
  | 'collect_deposit'
  | 'return_deposit'
  | 'send_letter'
  | 'acknowledge_letter'
  | 'generate_quittance'
  | 'generate_pdf'
  | 'import_document'
  | 'upload_file'
  | 'login'
  | 'logout'
  | 'backup'
  | 'restore'
  | 'system'

export type AuditEntityType =
  | 'property'
  | 'tenant'
  | 'lease'
  | 'owner'
  | 'document'
  | 'inventory'
  | 'rent_payment'
  | 'charge'
  | 'letter'
  | 'notification_config'
  | 'user'
  | 'task'
  | 'irl_revision'
  | 'late_payment_escalation'
  | 'deposit_deduction'
  | 'tax_proposal'
  | 'legal_update'
  | 'system'

export interface AuditEntry {
  id: string
  action: string
  entityType: string
  entityId: string | null
  actorId: string | null
  actorName: string | null
  details: string | null
  createdAt: Date
}

export async function logAction(input: {
  action: string
  entityType: string
  entityId?: string
  actorId?: string
  actorName?: string
  details?: string
}): Promise<void> {
  const db = getDb()
  await db.insert(auditLog).values({
    id: generateId(),
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    actorId: input.actorId ?? null,
    actorName: input.actorName ?? null,
    details: input.details ?? null,
    createdAt: new Date(),
  })
}

export async function listAuditLog(filters?: {
  action?: string
  entityType?: string
  entityId?: string
  actorId?: string
  from?: Date
  to?: Date
  limit?: number
}): Promise<AuditEntry[]> {
  const db = getDb()
  const conditions = []

  if (filters?.action) conditions.push(eq(auditLog.action, filters.action))
  if (filters?.entityType) conditions.push(eq(auditLog.entityType, filters.entityType))
  if (filters?.entityId) conditions.push(eq(auditLog.entityId, filters.entityId))
  if (filters?.actorId) conditions.push(eq(auditLog.actorId, filters.actorId))
  if (filters?.from) conditions.push(gte(auditLog.createdAt, filters.from))
  if (filters?.to) conditions.push(lte(auditLog.createdAt, filters.to))

  const limit = filters?.limit ?? 100

  if (conditions.length > 0) {
    return db
      .select()
      .from(auditLog)
      .where(and(...conditions))
      .orderBy(desc(auditLog.createdAt))
      .limit(limit) as Promise<AuditEntry[]>
  }
  return db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(limit) as Promise<
    AuditEntry[]
  >
}

export async function getRecentActivity(limit = 20): Promise<AuditEntry[]> {
  return listAuditLog({ limit })
}
