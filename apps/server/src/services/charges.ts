import { getDb } from '@locagest/db'
import { charges } from '@locagest/db/schema'
import { and, desc, eq } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'

export async function listCharges(filters?: {
  propertyId?: string
  leaseId?: string
  category?: string
}) {
  const db = getDb()
  const conditions = []
  if (filters?.propertyId) conditions.push(eq(charges.propertyId, filters.propertyId))
  if (filters?.leaseId) conditions.push(eq(charges.leaseId, filters.leaseId))
  if (filters?.category) {
    conditions.push(eq(charges.category, filters.category as typeof charges.$inferInsert.category))
  }

  if (conditions.length > 0) {
    return db
      .select()
      .from(charges)
      .where(and(...conditions))
      .orderBy(desc(charges.date))
  }
  return db.select().from(charges).orderBy(desc(charges.date))
}

export async function getCharge(id: string) {
  const db = getDb()
  const [charge] = await db.select().from(charges).where(eq(charges.id, id)).limit(1)
  return charge ?? null
}

export async function createCharge(input: {
  propertyId: string
  leaseId?: string
  category: string
  description: string
  amount: number
  date: Date
  isDeductible?: boolean
  isRecurring?: boolean
  recurrencePeriod?: string
  paidBy?: string
  notes?: string
}) {
  const db = getDb()
  const id = generateId()
  const now = new Date()

  await db.insert(charges).values({
    id,
    propertyId: input.propertyId,
    leaseId: input.leaseId || null,
    category: input.category as typeof charges.$inferInsert.category,
    description: input.description,
    amount: input.amount,
    date: input.date,
    isDeductible: input.isDeductible ?? false,
    isRecurring: input.isRecurring ?? false,
    recurrencePeriod: (input.recurrencePeriod as 'monthly' | 'quarterly' | 'annual') ?? null,
    paidBy: (input.paidBy as 'owner' | 'tenant' | 'manager') ?? 'owner',
    notes: input.notes || null,
    createdAt: now,
    updatedAt: now,
  })

  return getCharge(id)
}

export async function updateCharge(
  id: string,
  input: {
    propertyId?: string
    leaseId?: string
    category?: string
    description?: string
    amount?: number
    date?: Date
    isDeductible?: boolean
    isRecurring?: boolean
    recurrencePeriod?: string
    paidBy?: string
    notes?: string
  },
) {
  const db = getDb()
  const now = new Date()

  const updates: Record<string, unknown> = { updatedAt: now }
  if (input.description) updates.description = input.description
  if (input.amount !== undefined) updates.amount = input.amount
  if (input.date) updates.date = input.date
  if (input.category) updates.category = input.category
  if (input.isDeductible !== undefined) updates.isDeductible = input.isDeductible
  if (input.isRecurring !== undefined) updates.isRecurring = input.isRecurring
  if (input.recurrencePeriod !== undefined)
    updates.recurrencePeriod = input.recurrencePeriod || null
  if (input.paidBy) updates.paidBy = input.paidBy
  if (input.leaseId !== undefined) updates.leaseId = input.leaseId || null
  if (input.notes !== undefined) updates.notes = input.notes || null

  await db.update(charges).set(updates).where(eq(charges.id, id))
  return getCharge(id)
}

export async function deleteCharge(id: string) {
  const db = getDb()
  await db.delete(charges).where(eq(charges.id, id))
}
