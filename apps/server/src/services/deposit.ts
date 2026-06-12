import { getDb } from '@locagest/db'
import { depositDeductions, inventories, inventoryItems, inventoryRooms, leases, owners, properties, propertyOwners, tenants } from '@locagest/db/schema'
import { and, eq } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'

type DepositDeduction = {
  id: string
  leaseId: string
  category: 'repair' | 'cleaning' | 'unpaid_rent' | 'unpaid_charges' | 'damage' | 'other'
  description: string
  amount: number
  inventoryItemId: string | null
  createdAt: Date
}

type DepositTimelineEvent = {
  type: 'collected' | 'return_deadline' | 'deduction_added' | 'returned'
  date: Date
  label: string
  details?: string
}

type CategoryLabel = {
  [K in DepositDeduction['category']]: string
}

const CATEGORY_LABELS: CategoryLabel = {
  repair: 'Réparation',
  cleaning: 'Nettoyage',
  unpaid_rent: 'Loyer impayé',
  unpaid_charges: 'Charges impayées',
  damage: 'Dommage',
  other: 'Autre',
}

export async function listDeductions(leaseId: string): Promise<DepositDeduction[]> {
  const db = getDb()
  return db
    .select()
    .from(depositDeductions)
    .where(eq(depositDeductions.leaseId, leaseId))
    .orderBy(depositDeductions.createdAt) as Promise<DepositDeduction[]>
}

export async function addDeduction(input: {
  leaseId: string
  category: DepositDeduction['category']
  description: string
  amount: number
  inventoryItemId?: string
}): Promise<DepositDeduction> {
  const db = getDb()
  const id = generateId()
  await db.insert(depositDeductions).values({
    id,
    leaseId: input.leaseId,
    category: input.category,
    description: input.description,
    amount: input.amount,
    inventoryItemId: input.inventoryItemId ?? null,
    createdAt: new Date(),
  })
  const [result] = await db
    .select()
    .from(depositDeductions)
    .where(eq(depositDeductions.id, id))
    .limit(1)
  return result as DepositDeduction
}

export async function deleteDeduction(id: string): Promise<void> {
  const db = getDb()
  await db.delete(depositDeductions).where(eq(depositDeductions.id, id))
}

export async function getDepositTimeline(leaseId: string): Promise<{
  events: DepositTimelineEvent[]
  depositAmount: number | null
  depositStatus: string
  collectedAt: Date | null
  returnDate: Date | null
  deductionsTotal: number
  netReturn: number | null
  returnDeadline: Date | null
  daysRemaining: number | null
}> {
  const db = getDb()
  const [lease] = await db
    .select()
    .from(leases)
    .where(eq(leases.id, leaseId))
    .limit(1)

  if (!lease) throw new Error('Bail introuvable')

  const deductions = await listDeductions(leaseId)
  const deductionsTotal = deductions.reduce((sum, d) => sum + d.amount, 0)
  const depositAmount = lease.depositAmount ?? 0
  const netReturn = Math.max(0, depositAmount - deductionsTotal)

  const events: DepositTimelineEvent[] = []
  const hasDeductions = deductionsTotal > 0
  const deadlineMonths = hasDeductions ? 2 : 1

  if (lease.depositStatus !== 'pending' && lease.startDate) {
    events.push({
      type: 'collected',
      date: lease.startDate,
      label: 'Dépôt de garantie encaissé',
      details: `${(depositAmount / 100).toFixed(2)} €`,
    })

    const leaseEnd = lease.endDate ?? lease.terminationDate
    if (leaseEnd) {
      const returnDeadline = new Date(leaseEnd)
      returnDeadline.setMonth(returnDeadline.getMonth() + deadlineMonths)

      events.push({
        type: 'return_deadline',
        date: returnDeadline,
        label: `Date limite de restitution (${deadlineMonths} mois)`,
        details: hasDeductions
          ? '2 mois car le bailleur effectue des retenues'
          : '1 mois sans retenue',
      })
    }
  }

  for (const d of deductions) {
    events.push({
      type: 'deduction_added',
      date: d.createdAt,
      label: `Retenue : ${CATEGORY_LABELS[d.category]}`,
      details: `${d.description} — ${(d.amount / 100).toFixed(2)} €`,
    })
  }

  if (lease.depositReturnDate) {
    events.push({
      type: 'returned',
      date: lease.depositReturnDate,
      label: 'Dépôt de garantie restitué',
      details: deductionsTotal > 0
        ? `Restitué : ${(netReturn / 100).toFixed(2)} € (retenues : ${(deductionsTotal / 100).toFixed(2)} €)`
        : `${(depositAmount / 100).toFixed(2)} €`,
    })
  }

  events.sort((a, b) => a.date.getTime() - b.date.getTime())

  let returnDeadline: Date | null = null
  let daysRemaining: number | null = null

  if (lease.depositStatus !== 'pending' && lease.depositStatus !== 'returned' && !(lease.depositStatus === 'partially_returned')) {
    const leaseEnd = lease.endDate ?? lease.terminationDate
    if (leaseEnd) {
      const hasDeductions = deductionsTotal > 0
      returnDeadline = new Date(leaseEnd)
      returnDeadline.setMonth(returnDeadline.getMonth() + (hasDeductions ? 2 : 1))
      const now = new Date()
      const diff = returnDeadline.getTime() - now.getTime()
      daysRemaining = Math.ceil(diff / (1000 * 60 * 60 * 24))
    }
  }

  return {
    events,
    depositAmount,
    depositStatus: lease.depositStatus,
    collectedAt: lease.startDate,
    returnDate: lease.depositReturnDate,
    deductionsTotal,
    netReturn,
    returnDeadline,
    daysRemaining,
  }
}

export async function suggestDeductionsFromInventory(leaseId: string): Promise<
  {
    itemId: string
    itemName: string
    roomName: string
    condition: string
    repairEstimate: number | null
    description: string
  }[]
> {
  const db = getDb()
  const [lease] = await db
    .select()
    .from(leases)
    .where(eq(leases.id, leaseId))
    .limit(1)

  if (!lease) return []

  const [exitInventory] = await db
    .select()
    .from(inventories)
    .where(
      and(
        eq(inventories.leaseId, lease.id),
        eq(inventories.type, 'exit'),
      ),
    )
    .limit(1)

  if (!exitInventory) return []

  const rooms = await db
    .select()
    .from(inventoryRooms)
    .where(eq(inventoryRooms.inventoryId, exitInventory.id))

  const damagedItems: {
    itemId: string
    itemName: string
    roomName: string
    condition: string
    repairEstimate: number | null
    description: string
  }[] = []

  for (const room of rooms) {
    const items = await db
      .select()
      .from(inventoryItems)
      .where(
        and(
          eq(inventoryItems.roomId, room.id),
          eq(inventoryItems.requiresRepair, true),
        ),
      )

    for (const item of items) {
      damagedItems.push({
        itemId: item.id,
        itemName: item.itemName,
        roomName: room.roomName,
        condition: item.condition,
        repairEstimate: item.repairEstimate,
        description: item.description ?? item.itemName,
      })
    }
  }

  return damagedItems
}

export async function collectDeposit(leaseId: string): Promise<void> {
  const db = getDb()
  await db
    .update(leases)
    .set({
      depositStatus: 'collected',
      updatedAt: new Date(),
    })
    .where(eq(leases.id, leaseId))
}

export async function returnDeposit(leaseId: string, returnDate: Date): Promise<void> {
  const db = getDb()
  const deductions = await listDeductions(leaseId)
  const totalDeductions = deductions.reduce((sum, d) => sum + d.amount, 0)
  const [lease] = await db
    .select({ depositAmount: leases.depositAmount })
    .from(leases)
    .where(eq(leases.id, leaseId))
    .limit(1)

  const depositAmount = lease?.depositAmount ?? 0
  const status = totalDeductions > 0 && totalDeductions < depositAmount
    ? 'partially_returned'
    : 'returned'

  await db
    .update(leases)
    .set({
      depositStatus: status,
      depositReturnDate: returnDate,
      updatedAt: new Date(),
    })
    .where(eq(leases.id, leaseId))
}

export async function getDepositReturnLetterData(leaseId: string): Promise<{
  landlordName: string
  landlordAddress: string
  tenantName: string
  tenantAddress: string
  propertyName: string
  propertyAddress: string
  leaseStartDate: Date
  leaseEndDate: Date | null
  depositAmount: number
  deductions: { category: string; description: string; amount: number }[]
  totalDeductions: number
  netReturn: number
  returnDate: Date
  hasDeductions: boolean
}> {
  const db = getDb()
  const [lease] = await db
    .select()
    .from(leases)
    .where(eq(leases.id, leaseId))
    .limit(1)

  if (!lease) throw new Error('Bail introuvable')

  const [tenant] = await db
    .select()
    .from(tenants)
    .where(eq(tenants.id, lease.tenantId))
    .limit(1)

  const [property] = await db
    .select()
    .from(properties)
    .where(eq(properties.id, lease.propertyId))
    .limit(1)

  if (!tenant || !property) throw new Error('Données manquantes pour générer la lettre')

  const deductions = await listDeductions(leaseId)
  const totalDeductions = deductions.reduce((sum, d) => sum + d.amount, 0)
  const depositAmount = lease.depositAmount ?? 0
  const netReturn = Math.max(0, depositAmount - totalDeductions)

  const [primaryOwnership] = await db
    .select()
    .from(propertyOwners)
    .where(
      and(
        eq(propertyOwners.propertyId, property.id),
        eq(propertyOwners.isPrimary, true),
      ),
    )
    .limit(1)

  let landlordName = property.name
  let landlordAddress = property.address ?? ''
  if (primaryOwnership) {
    const [owner] = await db
      .select()
      .from(owners)
      .where(eq(owners.id, primaryOwnership.ownerId))
      .limit(1)
    if (owner) {
      landlordName = owner.name
      landlordAddress = owner.address ?? ''
    }
  }

  return {
    landlordName,
    landlordAddress,
    tenantName: `${tenant.firstName} ${tenant.lastName}`,
    tenantAddress: tenant.address ?? '',
    propertyName: property.name,
    propertyAddress: property.address ?? '',
    leaseStartDate: lease.startDate,
    leaseEndDate: lease.endDate ?? lease.terminationDate,
    depositAmount,
    deductions: deductions.map((d) => ({
      category: CATEGORY_LABELS[d.category],
      description: d.description,
      amount: d.amount,
    })),
    totalDeductions,
    netReturn,
    returnDate: lease.depositReturnDate ?? new Date(),
    hasDeductions: totalDeductions > 0,
  }
}
