import { getDb } from '@locagest/db'
import { owners, sciMembers } from '@locagest/db/schema'
import { eq } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'

export async function listOwners() {
  const db = getDb()
  return db.select().from(owners).orderBy(owners.name)
}

export async function getOwner(id: string) {
  const db = getDb()
  const [owner] = await db.select().from(owners).where(eq(owners.id, id)).limit(1)
  if (!owner) return null

  if (owner.type === 'sci' || owner.type === 'indivision') {
    const members = await db.select().from(sciMembers).where(eq(sciMembers.sciId, id))
    return { ...owner, members }
  }
  return { ...owner, members: [] }
}

export async function createOwner(input: {
  type: string
  name: string
  email?: string
  phone?: string
  address?: string
  siret?: string
  capitalSocial?: number
  notes?: string
  members?: Array<{
    memberName: string
    memberType: string
    partsSociales?: number
    ownershipPct?: number
  }>
}) {
  const db = getDb()
  const id = generateId()
  const now = new Date()

  await db.insert(owners).values({
    id,
    type: input.type as 'individual' | 'sci' | 'company',
    name: input.name,
    email: input.email || null,
    phone: input.phone || null,
    address: input.address || null,
    siret: input.siret || null,
    capitalSocial: input.capitalSocial || null,
    notes: input.notes || null,
    createdAt: now,
    updatedAt: now,
  })

  if ((input.type === 'sci' || input.type === 'indivision') && input.members?.length) {
    await db.insert(sciMembers).values(
      input.members.map((member) => ({
        id: generateId(),
        sciId: id,
        memberName: member.memberName,
        memberType: member.memberType as 'associe' | 'gerant',
        partsSociales: member.partsSociales ?? null,
        ownershipPct: member.ownershipPct ?? null,
      })),
    )
  }

  return getOwner(id)
}

export async function updateOwner(
  id: string,
  input: {
    type?: string
    name?: string
    email?: string
    phone?: string
    address?: string
    siret?: string
    capitalSocial?: number
    notes?: string
    members?: Array<{
      memberName: string
      memberType: string
      partsSociales?: number
      ownershipPct?: number
    }>
  },
) {
  const db = getDb()
  const now = new Date()

  const updates: Record<string, unknown> = { updatedAt: now }
  if (input.name) updates.name = input.name
  if (input.type) updates.type = input.type
  if (input.email !== undefined) updates.email = input.email || null
  if (input.phone !== undefined) updates.phone = input.phone || null
  if (input.address !== undefined) updates.address = input.address || null
  if (input.siret !== undefined) updates.siret = input.siret || null
  if (input.capitalSocial !== undefined) updates.capitalSocial = input.capitalSocial
  if (input.notes !== undefined) updates.notes = input.notes || null

  await db.update(owners).set(updates).where(eq(owners.id, id))

  if (input.members) {
    await db.delete(sciMembers).where(eq(sciMembers.sciId, id))
    if (input.members.length > 0) {
      await db.insert(sciMembers).values(
        input.members.map((member) => ({
          id: generateId(),
          sciId: id,
          memberName: member.memberName,
          memberType: member.memberType as 'associe' | 'gerant',
          partsSociales: member.partsSociales ?? null,
          ownershipPct: member.ownershipPct ?? null,
        })),
      )
    }
  }

  return getOwner(id)
}

export async function deleteOwner(id: string) {
  const db = getDb()
  await db.delete(sciMembers).where(eq(sciMembers.sciId, id))
  await db.delete(owners).where(eq(owners.id, id))
}
