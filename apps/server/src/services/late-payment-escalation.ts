import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import { getDb } from '@locagest/db'
import type { EscalationStep } from '@locagest/db/schema'
import {
  latePaymentEscalations,
  leases,
  properties,
  rentPayments,
  tenants,
} from '@locagest/db/schema'
import { formatCurrency, generateId } from '../lib/utils.ts'
import { sendNotification } from './notifications.ts'

const ESCALATION_THRESHOLDS: Record<EscalationStep, number> = {
  reminder: 5,
  formal_notice: 15,
  huissier_referral: 30,
}

function computeDueDate(
  payment: typeof rentPayments.$inferSelect,
  paymentDay: number | null,
): Date {
  const day = paymentDay ?? 1
  return new Date(payment.periodYear, payment.periodMonth - 1, day)
}

function computeDaysOverdue(dueDate: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24)))
}

function determineStep(daysOverdue: number): EscalationStep {
  if (daysOverdue >= ESCALATION_THRESHOLDS.huissier_referral) return 'huissier_referral'
  if (daysOverdue >= ESCALATION_THRESHOLDS.formal_notice) return 'formal_notice'
  return 'reminder'
}

export interface LatePaymentWithDetails {
  escalation: typeof latePaymentEscalations.$inferSelect
  payment: typeof rentPayments.$inferSelect
  lease: typeof leases.$inferSelect
  tenant: typeof tenants.$inferSelect
  property: typeof properties.$inferSelect
}

export async function detectAndCreateEscalations(): Promise<number> {
  const db = getDb()
  const now = new Date()

  const latePayments = await db
    .select({
      payment: rentPayments,
      lease: leases,
    })
    .from(rentPayments)
    .innerJoin(leases, eq(rentPayments.leaseId, leases.id))
    .where(eq(rentPayments.status, 'late'))

  let created = 0
  for (const { payment, lease } of latePayments) {
    const [existing] = await db
      .select({ id: latePaymentEscalations.id })
      .from(latePaymentEscalations)
      .where(
        and(
          eq(latePaymentEscalations.paymentId, payment.id),
          isNull(latePaymentEscalations.resolvedAt),
        ),
      )
      .limit(1)

    if (existing) continue

    const dueDate = computeDueDate(payment, lease.paymentDay)
    const daysOverdue = computeDaysOverdue(dueDate, now)
    const amountOwed = payment.totalExpected - payment.amountPaid
    const currentStep = determineStep(daysOverdue)

    await db.insert(latePaymentEscalations).values({
      id: generateId(),
      paymentId: payment.id,
      leaseId: lease.id,
      currentStep,
      daysOverdue,
      amountOwed,
      lateFeeAccrued: payment.lateFee ?? 0,
      createdAt: now,
      updatedAt: now,
    })
    created++
  }

  return created
}

export async function getActiveEscalations(): Promise<LatePaymentWithDetails[]> {
  const db = getDb()

  return db
    .select({
      escalation: latePaymentEscalations,
      payment: rentPayments,
      lease: leases,
      tenant: tenants,
      property: properties,
    })
    .from(latePaymentEscalations)
    .innerJoin(rentPayments, eq(latePaymentEscalations.paymentId, rentPayments.id))
    .innerJoin(leases, eq(latePaymentEscalations.leaseId, leases.id))
    .innerJoin(tenants, eq(leases.tenantId, tenants.id))
    .innerJoin(properties, eq(leases.propertyId, properties.id))
    .where(isNull(latePaymentEscalations.resolvedAt))
}

export async function getResolvedEscalations(): Promise<LatePaymentWithDetails[]> {
  const db = getDb()

  return db
    .select({
      escalation: latePaymentEscalations,
      payment: rentPayments,
      lease: leases,
      tenant: tenants,
      property: properties,
    })
    .from(latePaymentEscalations)
    .innerJoin(rentPayments, eq(latePaymentEscalations.paymentId, rentPayments.id))
    .innerJoin(leases, eq(latePaymentEscalations.leaseId, leases.id))
    .innerJoin(tenants, eq(leases.tenantId, tenants.id))
    .innerJoin(properties, eq(leases.propertyId, properties.id))
    .where(isNotNull(latePaymentEscalations.resolvedAt))
}

export async function advanceEscalation(
  escalationId: string,
  step: EscalationStep,
): Promise<typeof latePaymentEscalations.$inferSelect | null> {
  const db = getDb()
  const now = new Date()

  const [existing] = await db
    .select()
    .from(latePaymentEscalations)
    .where(eq(latePaymentEscalations.id, escalationId))
    .limit(1)

  if (!existing || existing.resolvedAt) return null

  const updates: Partial<typeof latePaymentEscalations.$inferInsert> = {
    currentStep: step,
    updatedAt: now,
  }

  if (step === 'reminder' && !existing.reminderSentAt) {
    updates.reminderSentAt = now
  }
  if (step === 'formal_notice' && !existing.formalNoticeSentAt) {
    updates.formalNoticeSentAt = now
  }
  if (step === 'huissier_referral' && !existing.huissierReferredAt) {
    updates.huissierReferredAt = now
  }

  const [updated] = await db
    .update(latePaymentEscalations)
    .set(updates)
    .where(eq(latePaymentEscalations.id, escalationId))
    .returning()

  if (updated && step !== existing.currentStep) {
    await notifyEscalationAdvanced(existing, step)
  }

  return updated ?? null
}

export async function resolveEscalation(
  escalationId: string,
): Promise<typeof latePaymentEscalations.$inferSelect | null> {
  const db = getDb()
  const now = new Date()

  const [updated] = await db
    .update(latePaymentEscalations)
    .set({ resolvedAt: now, updatedAt: now })
    .where(eq(latePaymentEscalations.id, escalationId))
    .returning()

  return updated ?? null
}

export async function refreshEscalations(): Promise<{ detected: number; updated: number }> {
  const db = getDb()
  const now = new Date()

  const detected = await detectAndCreateEscalations()

  const active = await db
    .select({
      escalation: latePaymentEscalations,
      payment: rentPayments,
      lease: leases,
    })
    .from(latePaymentEscalations)
    .innerJoin(rentPayments, eq(latePaymentEscalations.paymentId, rentPayments.id))
    .innerJoin(leases, eq(latePaymentEscalations.leaseId, leases.id))
    .where(isNull(latePaymentEscalations.resolvedAt))

  let updated = 0
  for (const { escalation, payment, lease } of active) {
    if (payment.status === 'paid' || payment.status === 'cancelled') {
      await db
        .update(latePaymentEscalations)
        .set({ resolvedAt: now, updatedAt: now })
        .where(eq(latePaymentEscalations.id, escalation.id))
      updated++
      continue
    }

    const dueDate = computeDueDate(payment, lease.paymentDay)
    const daysOverdue = computeDaysOverdue(dueDate, now)
    const amountOwed = payment.totalExpected - payment.amountPaid
    const targetStep = determineStep(daysOverdue)

    await db
      .update(latePaymentEscalations)
      .set({
        daysOverdue,
        amountOwed,
        lateFeeAccrued: payment.lateFee ?? 0,
        currentStep: targetStep,
        updatedAt: now,
      })
      .where(eq(latePaymentEscalations.id, escalation.id))
    updated++
  }

  return { detected, updated }
}

async function notifyEscalationAdvanced(
  escalation: typeof latePaymentEscalations.$inferSelect,
  step: EscalationStep,
): Promise<void> {
  const db = getDb()

  const [row] = await db
    .select({
      payment: rentPayments,
      tenant: tenants,
      property: properties,
    })
    .from(rentPayments)
    .innerJoin(leases, eq(rentPayments.leaseId, leases.id))
    .innerJoin(tenants, eq(leases.tenantId, tenants.id))
    .innerJoin(properties, eq(leases.propertyId, properties.id))
    .where(eq(rentPayments.id, escalation.paymentId))
    .limit(1)

  if (!row) return

  const stepLabels: Record<EscalationStep, string> = {
    reminder: 'Relance',
    formal_notice: 'Mise en demeure',
    huissier_referral: 'Référé huissier',
  }

  await sendNotification({
    type: 'rent_late',
    title: `${stepLabels[step]} — ${row.property.name}`,
    message: `Impayé ${formatCurrency(escalation.amountOwed)} pour ${row.property.name}. Locataire : ${row.tenant.firstName} ${row.tenant.lastName}. Étape : ${stepLabels[step]}.`,
    entityType: 'payment',
    entityId: escalation.paymentId,
  })
}

export function getStepThreshold(step: EscalationStep): number {
  return ESCALATION_THRESHOLDS[step]
}

export function getEscalationStats(escalations: LatePaymentWithDetails[]) {
  const totalOwed = escalations.reduce((sum, e) => sum + e.escalation.amountOwed, 0)
  const totalFees = escalations.reduce((sum, e) => sum + e.escalation.lateFeeAccrued, 0)
  const byStep = {
    reminder: escalations.filter((e) => e.escalation.currentStep === 'reminder').length,
    formal_notice: escalations.filter((e) => e.escalation.currentStep === 'formal_notice').length,
    huissier_referral: escalations.filter((e) => e.escalation.currentStep === 'huissier_referral')
      .length,
  }
  return { totalOwed, totalFees, byStep, count: escalations.length }
}
