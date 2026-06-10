import { getDb } from '@locagest/db'
import { leases, rentPayments } from '@locagest/db/schema'
import { and, desc, eq, sql } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'

export async function listRentPayments(filters?: {
  leaseId?: string
  periodYear?: number
  periodMonth?: number
  status?: string
}) {
  const db = getDb()
  const conditions = []
  if (filters?.leaseId) conditions.push(eq(rentPayments.leaseId, filters.leaseId))
  if (filters?.periodYear) conditions.push(eq(rentPayments.periodYear, filters.periodYear))
  if (filters?.periodMonth) conditions.push(eq(rentPayments.periodMonth, filters.periodMonth))
  if (filters?.status) {
    conditions.push(
      eq(
        rentPayments.status,
        filters.status as 'pending' | 'partial' | 'paid' | 'late' | 'cancelled',
      ),
    )
  }

  if (conditions.length > 0) {
    return db
      .select()
      .from(rentPayments)
      .where(and(...conditions))
      .orderBy(desc(rentPayments.periodYear), desc(rentPayments.periodMonth))
  }
  return db
    .select()
    .from(rentPayments)
    .orderBy(desc(rentPayments.periodYear), desc(rentPayments.periodMonth))
}

export async function getRentPayment(id: string) {
  const db = getDb()
  const [payment] = await db.select().from(rentPayments).where(eq(rentPayments.id, id)).limit(1)
  return payment ?? null
}

export async function createRentPayment(input: {
  leaseId: string
  periodYear: number
  periodMonth: number
  rentAmount: number
  chargesAmount?: number
  totalExpected: number
}) {
  const db = getDb()
  const id = generateId()
  const now = new Date()

  await db.insert(rentPayments).values({
    id,
    leaseId: input.leaseId,
    periodYear: input.periodYear,
    periodMonth: input.periodMonth,
    rentAmount: input.rentAmount,
    chargesAmount: input.chargesAmount ?? 0,
    totalExpected: input.totalExpected,
    amountPaid: 0,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  })

  return getRentPayment(id)
}

export async function updateRentPayment(
  id: string,
  input: {
    amountPaid?: number
    paidDate?: Date | null
    paymentMethod?: string
    status?: string
    lateFee?: number
    notes?: string
  },
) {
  const db = getDb()
  const now = new Date()
  const current = await getRentPayment(id)
  if (!current) return null

  const updates: Record<string, unknown> = { updatedAt: now }
  if (input.amountPaid !== undefined) updates.amountPaid = input.amountPaid
  if (input.paidDate !== undefined) updates.paidDate = input.paidDate ?? null
  if (input.paymentMethod) updates.paymentMethod = input.paymentMethod
  if (input.lateFee !== undefined) updates.lateFee = input.lateFee
  if (input.notes !== undefined) updates.notes = input.notes || null

  if (input.status) {
    updates.status = input.status
  } else if (input.amountPaid !== undefined) {
    const totalExpected = current.totalExpected
    const amountPaid = input.amountPaid
    if (amountPaid >= totalExpected) {
      updates.status = 'paid'
      if (!updates.paidDate) updates.paidDate = now
    } else if (amountPaid > 0) {
      updates.status = 'partial'
    }
  }

  await db.update(rentPayments).set(updates).where(eq(rentPayments.id, id))
  return getRentPayment(id)
}

export async function generateMonthlyPayments(year: number, month: number) {
  const db = getDb()
  const activeLeases = await db.select().from(leases).where(eq(leases.status, 'active'))

  const created = []
  for (const lease of activeLeases) {
    const existing = await db
      .select()
      .from(rentPayments)
      .where(
        and(
          eq(rentPayments.leaseId, lease.id),
          eq(rentPayments.periodYear, year),
          eq(rentPayments.periodMonth, month),
        ),
      )
      .limit(1)

    if (existing.length === 0) {
      const totalExpected = lease.rentAmount + lease.chargesAmount
      const payment = await createRentPayment({
        leaseId: lease.id,
        periodYear: year,
        periodMonth: month,
        rentAmount: lease.rentAmount,
        chargesAmount: lease.chargesAmount,
        totalExpected,
      })
      if (payment) created.push(payment)
    }
  }

  return created
}

export async function detectLatePayments() {
  const db = getDb()
  const now = new Date()
  const payments = await db.select().from(rentPayments).where(eq(rentPayments.status, 'pending'))

  const latePayments = []
  for (const payment of payments) {
    const lease = await db
      .select({ paymentDay: leases.paymentDay })
      .from(leases)
      .where(eq(leases.id, payment.leaseId))
      .limit(1)

    if (lease.length === 0) continue

    const dueDate = new Date(payment.periodYear, payment.periodMonth - 1, lease[0]?.paymentDay ?? 1)
    if (now > dueDate) {
      const daysLate = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24))
      const lateFee = Math.round(payment.totalExpected * 0.1 * (daysLate / 30))
      const updated = await updateRentPayment(payment.id, {
        status: 'late',
        lateFee,
      })
      if (updated) latePayments.push(updated)
    }
  }

  return latePayments
}

export async function getFinancialSummary(filters?: { propertyId?: string }) {
  const db = getDb()

  const paymentsQuery = db
    .select({
      totalExpected: sql<number>`coalesce(sum(${rentPayments.totalExpected}), 0)`,
      totalPaid: sql<number>`coalesce(sum(${rentPayments.amountPaid}), 0)`,
      totalLateFees: sql<number>`coalesce(sum(${rentPayments.lateFee}), 0)`,
      pendingCount: sql<number>`count(case when ${rentPayments.status} = 'pending' then 1 end)`,
      paidCount: sql<number>`count(case when ${rentPayments.status} = 'paid' then 1 end)`,
      lateCount: sql<number>`count(case when ${rentPayments.status} = 'late' then 1 end)`,
    })
    .from(rentPayments)

  const [summary] = filters?.propertyId
    ? await paymentsQuery
        .leftJoin(leases, eq(rentPayments.leaseId, leases.id))
        .where(eq(leases.propertyId, filters.propertyId))
    : await paymentsQuery

  return summary
}

export async function deleteRentPayment(id: string) {
  const db = getDb()
  await db.delete(rentPayments).where(eq(rentPayments.id, id))
}
