import { getDb } from '@locagest/db'
import { documents, leases, properties, rentPayments, tenants } from '@locagest/db/schema'
import { and, eq, gte, lte, sql } from 'drizzle-orm'

export interface DashboardData {
  propertiesCount: number
  activeLeases: number
  tenantsCount: number
  monthlyIncome: number
  pendingPayments: number
  latePayments: number
  expiringDocuments: number
  upcomingLeaseEnds: number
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

  return {
    propertiesCount: Number(propCount?.count ?? 0),
    activeLeases: Number(leaseCount?.count ?? 0),
    tenantsCount: Number(tenantCount?.count ?? 0),
    monthlyIncome: Number(monthPayments?.total ?? 0),
    pendingPayments: Number(monthPayments?.pending ?? 0),
    latePayments: Number(monthPayments?.late ?? 0),
    expiringDocuments: Number(expiringDocs?.count ?? 0),
    upcomingLeaseEnds: Number(endingLeases?.count ?? 0),
    recentActivity: [],
  }
}
