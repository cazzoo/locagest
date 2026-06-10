import { getDb } from '@locagest/db'
import { leases, properties, tenants } from '@locagest/db/schema'
import { getLatestIrl, type IrlQuarter } from '@locagest/shared'
import { and, eq } from 'drizzle-orm'
import { sendNotification } from './notifications.ts'

export interface RevisionPreview {
  leaseId: string
  propertyName: string
  tenantName: string
  currentRent: number
  currentIrlValue: number | null
  currentIrlQuarter: string | null
  newIrlValue: number
  newIrlQuarter: IrlQuarter
  newRent: number
  increaseAmount: number
  increasePercent: number
  revisionDate: Date
}

export function computeRevision(
  currentRent: number,
  oldIrl: number,
  newIrl: number,
): { newRent: number; increaseAmount: number; increasePercent: number } {
  const newRent = Math.round((currentRent * newIrl) / oldIrl)
  const increaseAmount = newRent - currentRent
  const increasePercent = Math.round(((newIrl - oldIrl) / oldIrl) * 10000) / 100
  return { newRent, increaseAmount, increasePercent }
}

export function getRevisionDate(leaseStartDate: Date, now: Date): Date {
  const anniversary = new Date(leaseStartDate)
  anniversary.setFullYear(now.getFullYear())
  if (anniversary > now) {
    anniversary.setFullYear(now.getFullYear() - 1)
  }
  return anniversary
}

export async function getLeasesDueForRevision(): Promise<RevisionPreview[]> {
  const db = getDb()
  const now = new Date()
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

  const activeLeases = await db
    .select({
      lease: leases,
      property: properties,
      tenant: tenants,
    })
    .from(leases)
    .innerJoin(properties, eq(leases.propertyId, properties.id))
    .innerJoin(tenants, eq(leases.tenantId, tenants.id))
    .where(and(eq(leases.status, 'active'), eq(leases.indexationType, 'irl')))

  const latestIrl = getLatestIrl()
  const results: RevisionPreview[] = []

  for (const { lease, property, tenant } of activeLeases) {
    const revisionDate = getRevisionDate(lease.startDate, now)

    const lastRevision = lease.lastIndexationDate
    if (lastRevision && lastRevision >= revisionDate) continue

    if (revisionDate < thirtyDaysAgo && !lastRevision) {
      results.push(buildPreview(lease, property, tenant, revisionDate, latestIrl))
      continue
    }

    if (revisionDate <= now) {
      results.push(buildPreview(lease, property, tenant, revisionDate, latestIrl))
    }
  }

  return results
}

function buildPreview(
  lease: typeof leases.$inferSelect,
  property: typeof properties.$inferSelect,
  tenant: typeof tenants.$inferSelect,
  revisionDate: Date,
  latestIrl: { quarter: IrlQuarter; value: number },
): RevisionPreview {
  const oldIrl = lease.lastIndexationRate ?? latestIrl.value
  const { newRent, increaseAmount, increasePercent } = computeRevision(
    lease.rentAmount,
    oldIrl,
    latestIrl.value,
  )

  return {
    leaseId: lease.id,
    propertyName: property.name,
    tenantName: `${tenant.firstName} ${tenant.lastName}`,
    currentRent: lease.rentAmount,
    currentIrlValue: lease.lastIndexationRate ?? null,
    currentIrlQuarter: null,
    newIrlValue: latestIrl.value,
    newIrlQuarter: latestIrl.quarter,
    newRent,
    increaseAmount,
    increasePercent,
    revisionDate,
  }
}

export async function applyRevision(leaseId: string): Promise<{
  oldRent: number
  newRent: number
  irlValue: number
  irlQuarter: IrlQuarter
} | null> {
  const db = getDb()
  const [lease] = await db.select().from(leases).where(eq(leases.id, leaseId)).limit(1)
  if (!lease) return null
  if (lease.status !== 'active' || lease.indexationType !== 'irl') return null

  const latestIrl = getLatestIrl()
  const oldIrl = lease.lastIndexationRate ?? latestIrl.value
  const { newRent } = computeRevision(lease.rentAmount, oldIrl, latestIrl.value)

  const now = new Date()
  await db
    .update(leases)
    .set({
      rentAmount: newRent,
      lastIndexationDate: now,
      lastIndexationRate: latestIrl.value,
      updatedAt: now,
    })
    .where(eq(leases.id, leaseId))

  return {
    oldRent: lease.rentAmount,
    newRent,
    irlValue: latestIrl.value,
    irlQuarter: latestIrl.quarter,
  }
}

export async function checkAndNotifyRentRevisions(): Promise<number> {
  const due = await getLeasesDueForRevision()
  let count = 0

  for (const rev of due) {
    await sendNotification({
      type: 'rent_revision',
      title: `Révision de loyer à venir — ${rev.propertyName}`,
      message: `Le loyer pour ${rev.tenantName} (${rev.propertyName}) peut être révisé. ${rev.increasePercent > 0 ? `Augmentation estimée : +${(rev.increaseAmount / 100).toFixed(2)}€ (${rev.increasePercent}%).` : 'Aucune augmentation.'}`,
      recipient: 'admin',
      entityType: 'lease',
      entityId: rev.leaseId,
    })
    count++
  }

  return count
}
