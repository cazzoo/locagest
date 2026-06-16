import { getDb } from '@locagest/db'
import { documents, leases, properties, rentPayments, tenants } from '@locagest/db/schema'
import { and, desc, eq, gte, lte, ne, sql } from 'drizzle-orm'

export interface DashboardData {
  propertiesCount: number
  activeLeases: number
  tenantsCount: number
  monthlyIncome: number
  pendingPayments: number
  latePayments: number
  expiringDocuments: number
  upcomingLeaseEnds: number
  vacantProperties: number
  vacancyLostRevenue: number
  complianceExpired: number
  complianceExpiring: number
  complianceMissing: number
  recentActivity: Array<{ type: string; label: string; date: string }>
}

export async function getDashboard(): Promise<DashboardData> {
  const db = getDb()
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1

  const [propCount] = await db.select({ count: sql<number>`count(*)` }).from(properties)

  const [leaseCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(leases)
    .where(eq(leases.status, 'active'))

  const [tenantCount] = await db.select({ count: sql<number>`count(*)` }).from(tenants)

  const [monthPayments] = await db
    .select({
      total: sql<number>`coalesce(sum(${rentPayments.amountPaid}), 0)`,
      pending: sql<number>`coalesce(sum(case when ${rentPayments.status} = 'pending' then 1 else 0 end), 0)`,
      late: sql<number>`coalesce(sum(case when ${rentPayments.status} = 'late' then 1 else 0 end), 0)`,
    })
    .from(rentPayments)
    .where(
      and(eq(rentPayments.periodYear, currentYear), eq(rentPayments.periodMonth, currentMonth)),
    )

  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
  const [expiringDocs] = await db
    .select({ count: sql<number>`count(*)` })
    .from(documents)
    .where(and(gte(documents.expiryDate, now), lte(documents.expiryDate, thirtyDays)))

  const [endingLeases] = await db
    .select({ count: sql<number>`count(*)` })
    .from(leases)
    .where(
      and(eq(leases.status, 'active'), gte(leases.endDate, now), lte(leases.endDate, thirtyDays)),
    )

  const vacancyStats = await computeVacancyStats(now)
  const complianceStats = await computeComplianceCounts(now)

  return {
    propertiesCount: Number(propCount?.count ?? 0),
    activeLeases: Number(leaseCount?.count ?? 0),
    tenantsCount: Number(tenantCount?.count ?? 0),
    monthlyIncome: Number(monthPayments?.total ?? 0),
    pendingPayments: Number(monthPayments?.pending ?? 0),
    latePayments: Number(monthPayments?.late ?? 0),
    expiringDocuments: Number(expiringDocs?.count ?? 0),
    upcomingLeaseEnds: Number(endingLeases?.count ?? 0),
    vacantProperties: vacancyStats.vacantCount,
    vacancyLostRevenue: vacancyStats.lostRevenue,
    complianceExpired: complianceStats.expired,
    complianceExpiring: complianceStats.expiring,
    complianceMissing: complianceStats.missing,
    recentActivity: [],
  }
}

async function computeComplianceCounts(now: Date): Promise<{
  expired: number
  expiring: number
  missing: number
}> {
  const db = getDb()
  const ninetyDaysAhead = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000)

  const allProperties = await db.select({ id: properties.id }).from(properties)
  if (allProperties.length === 0) {
    return { expired: 0, expiring: 0, missing: 0 }
  }

  const MANDATORY = [
    'dpe',
    'gas_certificate',
    'electric_certificate',
    'amiante',
    'plomb',
    'ernt',
    'erp',
    'insurance',
    'insurance_policy',
  ]
  const propDocs = await db
    .select({
      entityId: documents.entityId,
      category: documents.category,
      expiryDate: documents.expiryDate,
    })
    .from(documents)
    .where(and(eq(documents.entityType, 'property')))

  const latestByPropCategory = new Map<string, Date | null>()
  for (const d of propDocs) {
    if (!MANDATORY.includes(d.category)) continue
    const key = `${d.entityId}:${d.category}`
    const existing = latestByPropCategory.get(key)
    if (!existing || (d.expiryDate && existing && d.expiryDate > existing)) {
      latestByPropCategory.set(key, d.expiryDate ?? null)
    }
  }

  let expired = 0
  let expiring = 0
  let missing = 0
  for (const prop of allProperties) {
    for (const cat of MANDATORY) {
      const expiry = latestByPropCategory.get(`${prop.id}:${cat}`)
      if (!expiry) {
        missing++
        continue
      }
      if (expiry < now) expired++
      else if (expiry <= ninetyDaysAhead) expiring++
    }
  }
  return { expired, expiring, missing }
}

interface VacancyStats {
  vacantCount: number
  lostRevenue: number
}

async function computeVacancyStats(now: Date): Promise<VacancyStats> {
  const db = getDb()
  const allProperties = await db.select({ id: properties.id }).from(properties)
  if (allProperties.length === 0) return { vacantCount: 0, lostRevenue: 0 }

  const activeLeases = await db
    .select({ propertyId: leases.propertyId })
    .from(leases)
    .where(eq(leases.status, 'active'))
  const occupiedPropertyIds = new Set(activeLeases.map((l) => l.propertyId))
  const vacantPropertyIds = allProperties
    .map((p) => p.id)
    .filter((id) => !occupiedPropertyIds.has(id))

  if (vacantPropertyIds.length === 0) return { vacantCount: 0, lostRevenue: 0 }

  const lastLeasesPerProperty = new Map<string, { rent: number | null; endDate: Date | null }>()
  for (const propertyId of vacantPropertyIds) {
    const [last] = await db
      .select({
        rentAmount: leases.rentAmount,
        endDate: leases.endDate,
        terminationDate: leases.terminationDate,
      })
      .from(leases)
      .where(and(eq(leases.propertyId, propertyId), ne(leases.status, 'active')))
      .orderBy(desc(leases.endDate))
      .limit(1)
    if (last) {
      lastLeasesPerProperty.set(propertyId, {
        rent: last.rentAmount,
        endDate: last.terminationDate ?? last.endDate,
      })
    }
  }

  let lostRevenue = 0
  for (const [, info] of lastLeasesPerProperty) {
    if (!info.rent || !info.endDate) continue
    const msPerMonth = 30 * 24 * 60 * 60 * 1000
    const monthsVacant = Math.max(
      0,
      Math.floor((now.getTime() - info.endDate.getTime()) / msPerMonth),
    )
    if (monthsVacant > 0) {
      lostRevenue += info.rent * monthsVacant
    }
  }

  return { vacantCount: vacantPropertyIds.length, lostRevenue }
}

export interface VacantProperty {
  propertyId: string
  propertyName: string
  propertyType: string
  address: string
  city: string
  postalCode: string
  lastRent: number | null
  vacantSince: Date | null
  daysVacant: number
  lostRevenue: number
}

export async function getVacantProperties(): Promise<VacantProperty[]> {
  const db = getDb()
  const now = new Date()
  const allProperties = await db.select().from(properties).orderBy(properties.name)
  if (allProperties.length === 0) return []

  const activeLeases = await db
    .select({ propertyId: leases.propertyId })
    .from(leases)
    .where(eq(leases.status, 'active'))
  const occupiedIds = new Set(activeLeases.map((l) => l.propertyId))
  const vacantProperties = allProperties.filter((p) => !occupiedIds.has(p.id))

  const result: VacantProperty[] = []
  for (const prop of vacantProperties) {
    const [last] = await db
      .select({
        rentAmount: leases.rentAmount,
        endDate: leases.endDate,
        terminationDate: leases.terminationDate,
      })
      .from(leases)
      .where(and(eq(leases.propertyId, prop.id), ne(leases.status, 'active')))
      .orderBy(desc(leases.endDate))
      .limit(1)

    const vacantSince = last ? (last.terminationDate ?? last.endDate) : null
    const daysVacant = vacantSince
      ? Math.max(0, Math.floor((now.getTime() - vacantSince.getTime()) / (24 * 60 * 60 * 1000)))
      : 0
    const monthsVacant = Math.floor(daysVacant / 30)
    const lostRevenue = last?.rentAmount ? last.rentAmount * monthsVacant : 0

    result.push({
      propertyId: prop.id,
      propertyName: prop.name,
      propertyType: prop.type,
      address: prop.address,
      city: prop.city,
      postalCode: prop.postalCode,
      lastRent: last?.rentAmount ?? null,
      vacantSince,
      daysVacant,
      lostRevenue,
    })
  }

  return result
}
