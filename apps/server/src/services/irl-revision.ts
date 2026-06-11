import { getDb } from '@locagest/db'
import { leases, owners, properties, propertyOwners, tenants } from '@locagest/db/schema'
import type { IrlQuarter } from '@locagest/shared'
import { and, desc, eq } from 'drizzle-orm'
import { getIrlValueForQuarter, getLatestIrlValue } from './irl-fetcher.ts'
import { sendNotification } from './notifications.ts'
import type { IndexationNoticeData } from './pdf-generator.ts'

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
  if (oldIrl <= 0 || newIrl <= 0) {
    return { newRent: currentRent, increaseAmount: 0, increasePercent: 0 }
  }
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

  const latestIrl = await getLatestIrlValue()
  const results: RevisionPreview[] = []

  for (const { lease, property, tenant } of activeLeases) {
    const revisionDate = getRevisionDate(lease.startDate, now)

    const lastRevision = lease.lastIndexationDate
    if (lastRevision && lastRevision >= revisionDate) continue

    if (revisionDate < thirtyDaysAgo && !lastRevision) {
      results.push(await buildPreview(lease, property, tenant, revisionDate, latestIrl))
      continue
    }

    if (revisionDate <= now) {
      results.push(await buildPreview(lease, property, tenant, revisionDate, latestIrl))
    }
  }

  return results
}

async function buildPreview(
  lease: typeof leases.$inferSelect,
  property: typeof properties.$inferSelect,
  tenant: typeof tenants.$inferSelect,
  revisionDate: Date,
  latestIrl: { quarter: IrlQuarter; value: number },
): RevisionPreview {
  const referenceQuarter = formatQuarter(lease.startDate)
  const refIrl = await getIrlValueForQuarter(referenceQuarter)
  const oldIrl = lease.lastIndexationRate ?? refIrl?.value ?? latestIrl.value
  const oldIrlQuarter = lease.lastIndexationRate
    ? await getIrlQuarterForValue(lease.lastIndexationRate)
    : referenceQuarter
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
    currentIrlValue: lease.lastIndexationRate ?? refIrl?.value ?? null,
    currentIrlQuarter: oldIrlQuarter,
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

  const latestIrl = await getLatestIrlValue()
  const referenceQuarter = formatQuarter(lease.startDate)
  const refIrl = await getIrlValueForQuarter(referenceQuarter)
  const oldIrl = lease.lastIndexationRate ?? refIrl?.value ?? latestIrl.value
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

export async function buildIndexationNotice(leaseId: string): Promise<IndexationNoticeData | null> {
  const db = getDb()
  const [lease] = await db.select().from(leases).where(eq(leases.id, leaseId)).limit(1)
  if (!lease || lease.status !== 'active' || lease.indexationType !== 'irl') return null

  const [property] = await db
    .select()
    .from(properties)
    .where(eq(properties.id, lease.propertyId))
    .limit(1)
  if (!property) return null

  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, lease.tenantId)).limit(1)
  if (!tenant) return null

  const ownerRows = await db
    .select({ owner: owners })
    .from(propertyOwners)
    .innerJoin(owners, eq(propertyOwners.ownerId, owners.id))
    .where(eq(propertyOwners.propertyId, property.id))
    .limit(1)

  const landlord = ownerRows[0]?.owner
  const latestIrl = await getLatestIrlValue()
  const referenceQuarter = formatQuarter(lease.startDate)
  const refIrl = await getIrlValueForQuarter(referenceQuarter)
  const oldIrl = lease.lastIndexationRate ?? refIrl?.value ?? latestIrl.value
  const { newRent, increasePercent } = computeRevision(lease.rentAmount, oldIrl, latestIrl.value)
  const revisionDate = getRevisionDate(lease.startDate, new Date())

  const oldIrlQuarter = lease.lastIndexationRate
    ? await getIrlQuarterForValue(lease.lastIndexationRate)
    : referenceQuarter

  return {
    landlordName: landlord?.name ?? 'Bailleur',
    landlordAddress: landlord?.address ?? '',
    tenantName: `${tenant.firstName} ${tenant.lastName}`,
    tenantAddress: tenant.address ?? '',
    propertyAddress: property.address,
    leaseRef: lease.leaseRef ?? null,
    leaseStartDate: lease.startDate,
    currentRent: lease.rentAmount,
    newRent,
    oldIrlValue: oldIrl,
    oldIrlQuarter: oldIrlQuarter,
    newIrlValue: latestIrl.value,
    newIrlQuarter: latestIrl.quarter,
    revisionDate,
    increasePercent,
  }
}

function formatQuarter(date: Date): string {
  const year = date.getFullYear()
  const month = date.getMonth()
  const q = Math.floor(month / 3) + 1
  return `${year}_T${q}`
}

async function getIrlQuarterForValue(value: number): Promise<string> {
  const db = getDb()
  const { irlHistory } = await import('@locagest/db/schema')
  const rows = await db.select().from(irlHistory).where(eq(irlHistory.value, value)).limit(1)
  if (rows.length > 0) return rows[0].quarter
  return 'N/A'
}
