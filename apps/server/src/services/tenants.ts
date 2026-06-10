import { getDb } from '@locagest/db'
import { tenants } from '@locagest/db/schema'
import { desc, eq } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'

export async function listTenants() {
  const db = getDb()
  return db.select().from(tenants).orderBy(desc(tenants.createdAt))
}

export async function getTenant(id: string) {
  const db = getDb()
  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, id)).limit(1)
  return tenant ?? null
}

export async function createTenant(input: {
  firstName: string
  lastName: string
  email: string
  phone?: string
  birthDate?: Date
  nationality?: string
  address?: string
  employer?: string
  annualIncome?: number
  guarantorName?: string
  guarantorEmail?: string
  guarantorPhone?: string
  notes?: string
}) {
  const db = getDb()
  const id = generateId()
  const now = new Date()

  await db.insert(tenants).values({
    id,
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    phone: input.phone || null,
    birthDate: input.birthDate || null,
    nationality: input.nationality || null,
    address: input.address || null,
    employer: input.employer || null,
    annualIncome: input.annualIncome ?? null,
    guarantorName: input.guarantorName || null,
    guarantorEmail: input.guarantorEmail || null,
    guarantorPhone: input.guarantorPhone || null,
    notes: input.notes || null,
    createdAt: now,
    updatedAt: now,
  })

  return getTenant(id)
}

export async function updateTenant(
  id: string,
  input: {
    firstName?: string
    lastName?: string
    email?: string
    phone?: string
    birthDate?: Date
    nationality?: string
    address?: string
    employer?: string
    annualIncome?: number
    guarantorName?: string
    guarantorEmail?: string
    guarantorPhone?: string
    notes?: string
  },
) {
  const db = getDb()
  const now = new Date()

  const updates: Record<string, unknown> = { updatedAt: now }
  if (input.firstName) updates.firstName = input.firstName
  if (input.lastName) updates.lastName = input.lastName
  if (input.email) updates.email = input.email
  if (input.phone !== undefined) updates.phone = input.phone || null
  if (input.birthDate !== undefined) updates.birthDate = input.birthDate || null
  if (input.nationality !== undefined) updates.nationality = input.nationality || null
  if (input.address !== undefined) updates.address = input.address || null
  if (input.employer !== undefined) updates.employer = input.employer || null
  if (input.annualIncome !== undefined) updates.annualIncome = input.annualIncome
  if (input.guarantorName !== undefined) updates.guarantorName = input.guarantorName || null
  if (input.guarantorEmail !== undefined) updates.guarantorEmail = input.guarantorEmail || null
  if (input.guarantorPhone !== undefined) updates.guarantorPhone = input.guarantorPhone || null
  if (input.notes !== undefined) updates.notes = input.notes || null

  await db.update(tenants).set(updates).where(eq(tenants.id, id))
  return getTenant(id)
}

export async function deleteTenant(id: string) {
  const db = getDb()
  await db.delete(tenants).where(eq(tenants.id, id))
}
