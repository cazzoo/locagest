import { getDb } from '@locagest/db'
import { leases } from '@locagest/db/schema'
import { and, desc, eq, like, sql } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'

async function _generateLeaseRef(startDate: Date): Promise<string> {
  const db = getDb()
  const year = startDate.getFullYear()
  const prefix = `BAIL-${year}`

  const [row] = await db
    .select({ maxRef: sql<string | null>`MAX(lease_ref)` })
    .from(leases)
    .where(like(leases.leaseRef, `${prefix}%`))

  const lastNum = row.maxRef ? Number.parseInt(row.maxRef.split('-').pop() ?? '0', 10) : 0
  const next = (lastNum + 1).toString().padStart(3, '0')
  return `${prefix}-${next}`
}

export async function listLeases(filters?: {
  propertyId?: string
  tenantId?: string
  status?: string
}) {
  const db = getDb()
  const conditions = []
  if (filters?.propertyId) conditions.push(eq(leases.propertyId, filters.propertyId))
  if (filters?.tenantId) conditions.push(eq(leases.tenantId, filters.tenantId))
  if (filters?.status)
    conditions.push(
      eq(leases.status, filters.status as 'draft' | 'active' | 'terminated' | 'renewed'),
    )

  if (conditions.length > 0) {
    return db
      .select()
      .from(leases)
      .where(and(...conditions))
      .orderBy(desc(leases.createdAt))
  }
  return db.select().from(leases).orderBy(desc(leases.createdAt))
}

export async function getLease(id: string) {
  const db = getDb()
  const [lease] = await db.select().from(leases).where(eq(leases.id, id)).limit(1)
  return lease ?? null
}

export async function createLease(input: {
  propertyId: string
  tenantId: string
  type?: string
  startDate: Date
  endDate?: Date | null
  rentAmount: number
  chargesAmount?: number
  depositAmount?: number
  paymentDay?: number
  indexationType?: string
  managedByThirdParty?: boolean
  thirdPartyManagerName?: string
  thirdPartyManagerFeesPct?: number
  notes?: string
}) {
  const db = getDb()
  const id = generateId()
  const now = new Date()
  const leaseRef = await generateLease(input.startDate)

  await db.insert(leases).values({
    id,
    leaseRef,
    propertyId: input.propertyId,
    tenantId: input.tenantId,
    type: (input.type ?? 'residential') as 'residential' | 'commercial' | 'seasonal' | 'mobility',
    status: 'draft',
    startDate: input.startDate,
    endDate: input.endDate ?? null,
    rentAmount: input.rentAmount,
    chargesAmount: input.chargesAmount ?? 0,
    depositAmount: input.depositAmount ?? null,
    depositStatus: input.depositAmount ? 'pending' : 'pending',
    paymentDay: input.paymentDay ?? 1,
    indexationType: (input.indexationType as 'irl' | 'none') ?? null,
    managedByThirdParty: input.managedByThirdParty ?? false,
    thirdPartyManagerName: input.thirdPartyManagerName || null,
    thirdPartyManagerFeesPct: input.thirdPartyManagerFeesPct ?? null,
    notes: input.notes || null,
    createdAt: now,
    updatedAt: now,
  })

  return getLease(id)
}

export async function updateLease(
  id: string,
  input: {
    propertyId?: string
    tenantId?: string
    type?: string
    status?: string
    startDate?: Date
    endDate?: Date | null
    rentAmount?: number
    chargesAmount?: number
    depositAmount?: number
    depositStatus?: string
    depositReturnDate?: Date | null
    paymentDay?: number
    indexationType?: string
    managedByThirdParty?: boolean
    thirdPartyManagerName?: string
    thirdPartyManagerFeesPct?: number
    terminationDate?: Date | null
    terminationReason?: string
    notes?: string
  },
) {
  const db = getDb()
  const now = new Date()

  const updates: Record<string, unknown> = { updatedAt: now }
  if (input.propertyId) updates.propertyId = input.propertyId
  if (input.tenantId) updates.tenantId = input.tenantId
  if (input.type) updates.type = input.type
  if (input.status) updates.status = input.status
  if (input.startDate) updates.startDate = input.startDate
  if (input.endDate !== undefined) updates.endDate = input.endDate ?? null
  if (input.rentAmount !== undefined) updates.rentAmount = input.rentAmount
  if (input.chargesAmount !== undefined) updates.chargesAmount = input.chargesAmount
  if (input.depositAmount !== undefined) updates.depositAmount = input.depositAmount
  if (input.depositStatus) updates.depositStatus = input.depositStatus
  if (input.depositReturnDate !== undefined)
    updates.depositReturnDate = input.depositReturnDate ?? null
  if (input.paymentDay !== undefined) updates.paymentDay = input.paymentDay
  if (input.indexationType !== undefined) updates.indexationType = input.indexationType
  if (input.managedByThirdParty !== undefined)
    updates.managedByThirdParty = input.managedByThirdParty
  if (input.thirdPartyManagerName !== undefined)
    updates.thirdPartyManagerName = input.thirdPartyManagerName || null
  if (input.thirdPartyManagerFeesPct !== undefined)
    updates.thirdPartyManagerFeesPct = input.thirdPartyManagerFeesPct
  if (input.terminationDate !== undefined) updates.terminationDate = input.terminationDate ?? null
  if (input.terminationReason !== undefined)
    updates.terminationReason = input.terminationReason || null
  if (input.notes !== undefined) updates.notes = input.notes || null

  await db.update(leases).set(updates).where(eq(leases.id, id))
  return getLease(id)
}

export async function activateLease(id: string) {
  const lease = await getLease(id)
  if (!lease) return null
  if (lease.status !== 'draft') {
    throw new Error('Seul un bail en brouillon peut être activé')
  }
  return updateLease(id, { status: 'active' })
}

export async function terminateLease(id: string, reason: string, terminationDate: Date) {
  const lease = await getLease(id)
  if (!lease) return null
  if (lease.status !== 'active') {
    throw new Error('Seul un bail actif peut être résilié')
  }
  return updateLease(id, {
    status: 'terminated',
    terminationDate,
    terminationReason: reason,
  })
}

export async function renewLease(
  id: string,
  newStartDate: Date,
  newEndDate?: Date,
  newRentAmount?: number,
) {
  const lease = await getLease(id)
  if (!lease) return null
  if (lease.status !== 'active' && lease.status !== 'terminated') {
    throw new Error('Seul un bail actif ou résilié peut être renouvelé')
  }

  await updateLease(id, { status: 'renewed' })

  return createLease({
    propertyId: lease.propertyId,
    tenantId: lease.tenantId,
    type: lease.type as string,
    startDate: newStartDate,
    endDate: newEndDate ?? null,
    rentAmount: newRentAmount ?? lease.rentAmount,
    chargesAmount: lease.chargesAmount,
    depositAmount: lease.depositAmount ?? undefined,
    paymentDay: lease.paymentDay,
    indexationType: lease.indexationType ?? undefined,
    managedByThirdParty: lease.managedByThirdParty,
    thirdPartyManagerName: lease.thirdPartyManagerName ?? undefined,
    thirdPartyManagerFeesPct: lease.thirdPartyManagerFeesPct ?? undefined,
    notes: lease.notes ?? undefined,
  })
}

export async function collectDeposit(id: string) {
  const lease = await getLease(id)
  if (!lease) return null
  if (lease.depositStatus !== 'pending') {
    throw new Error('Le dépôt de garantie doit être en attente pour être encaissé')
  }
  return updateLease(id, { depositStatus: 'collected' })
}

export async function returnDeposit(id: string, returnDate: Date) {
  const lease = await getLease(id)
  if (!lease) return null
  if (lease.depositStatus !== 'collected' && lease.depositStatus !== 'partially_returned') {
    throw new Error('Le dépôt de garantie doit avoir été encaissé pour être restitué')
  }
  return updateLease(id, { depositStatus: 'returned', depositReturnDate: returnDate })
}

export async function deleteLease(id: string) {
  const db = getDb()
  await db.delete(leases).where(eq(leases.id, id))
}
