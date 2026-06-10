import { getDb } from '@locagest/db'
import {
  charges,
  leases,
  owners,
  properties,
  propertyOwners,
  rentPayments,
} from '@locagest/db/schema'
import { and, desc, eq, gte, lte, sql } from 'drizzle-orm'

export interface YearReport {
  year: number
  totalExpectedRent: number
  totalPaidRent: number
  totalLateFees: number
  totalCharges: number
  totalDeductibleCharges: number
  netIncome: number
  collectionRate: number
}

export interface PropertyReport {
  propertyId: string
  propertyName: string
  propertyType: string
  address: string
  expectedRent: number
  paidRent: number
  totalCharges: number
  deductibleCharges: number
  netIncome: number
  paymentsCount: number
  chargesCount: number
}

export interface OwnerReport {
  ownerId: string
  ownerName: string
  ownershipPct: number
  propertiesCount: number
  shareIncome: number
  shareCharges: number
  shareNet: number
}

export interface CategoryBreakdown {
  category: string
  total: number
  deductible: number
  count: number
}

export interface TaxReport {
  year: number
  properties: Array<{
    name: string
    address: string
    grossRent: number
    deductibleCharges: number
    netTaxable: number
    chargeDetails: Array<{ category: string; amount: number }>
  }>
  totals: {
    grossRent: number
    totalDeductible: number
    netTaxable: number
  }
}

function yearRange(year: number): { start: Date; end: Date } {
  return {
    start: new Date(year, 0, 1),
    end: new Date(year, 11, 31, 23, 59, 59),
  }
}

export async function getYearReport(year: number): Promise<YearReport> {
  const db = getDb()
  const { start, end } = yearRange(year)

  const paymentRows = await db
    .select({
      totalExpected: sql<number>`coalesce(sum(${rentPayments.totalExpected}), 0)`,
      totalPaid: sql<number>`coalesce(sum(${rentPayments.amountPaid}), 0)`,
      lateFees: sql<number>`coalesce(sum(${rentPayments.lateFee}), 0)`,
      count: sql<number>`count(*)`,
    })
    .from(rentPayments)
    .where(and(gte(rentPayments.periodYear, year), lte(rentPayments.periodYear, year)))

  const chargeRows = await db
    .select({
      total: sql<number>`coalesce(sum(${charges.amount}), 0)`,
      deductible: sql<number>`coalesce(sum(case when ${charges.isDeductible} = 1 then ${charges.amount} else 0 end), 0)`,
    })
    .from(charges)
    .where(and(gte(charges.date, start), lte(charges.date, end)))

  const totalExpected = Number(paymentRows[0]?.totalExpected ?? 0)
  const totalPaid = Number(paymentRows[0]?.totalPaid ?? 0)
  const totalLateFees = Number(paymentRows[0]?.lateFees ?? 0)
  const totalCharges = Number(chargeRows[0]?.total ?? 0)
  const totalDeductibleCharges = Number(chargeRows[0]?.deductible ?? 0)
  const netIncome = totalPaid - totalCharges

  return {
    year,
    totalExpectedRent: totalExpected,
    totalPaidRent: totalPaid,
    totalLateFees: totalLateFees,
    totalCharges,
    totalDeductibleCharges,
    netIncome,
    collectionRate: totalExpected > 0 ? Math.round((totalPaid / totalExpected) * 10000) / 100 : 0,
  }
}

export async function getPropertyReports(year: number): Promise<PropertyReport[]> {
  const db = getDb()
  const { start, end } = yearRange(year)
  const allProperties = await db.select().from(properties)
  const allLeases = await db.select().from(leases)

  const yearPayments = await db.select().from(rentPayments).where(eq(rentPayments.periodYear, year))

  const yearCharges = await db
    .select()
    .from(charges)
    .where(and(gte(charges.date, start), lte(charges.date, end)))

  return allProperties.map((prop) => {
    const propLeaseIds = allLeases.filter((l) => l.propertyId === prop.id).map((l) => l.id)

    const propPayments = yearPayments.filter((p) => propLeaseIds.includes(p.leaseId))
    const propCharges = yearCharges.filter((c) => c.propertyId === prop.id)

    const expectedRent = propPayments.reduce((s, p) => s + p.totalExpected, 0)
    const paidRent = propPayments.reduce((s, p) => s + p.amountPaid, 0)
    const totalCharges = propCharges.reduce((s, c) => s + c.amount, 0)
    const deductibleCharges = propCharges
      .filter((c) => c.isDeductible)
      .reduce((s, c) => s + c.amount, 0)

    return {
      propertyId: prop.id,
      propertyName: prop.name,
      propertyType: prop.type,
      address: `${prop.address}, ${prop.postalCode} ${prop.city}`,
      expectedRent,
      paidRent,
      totalCharges,
      deductibleCharges,
      netIncome: paidRent - totalCharges,
      paymentsCount: propPayments.length,
      chargesCount: propCharges.length,
    }
  })
}

export async function getOwnerReports(year: number): Promise<OwnerReport[]> {
  const db = getDb()
  const propReports = await getPropertyReports(year)
  const allOwners = await db.select().from(owners)
  const allPropertyOwners = await db.select().from(propertyOwners)

  const ownerProperties = new Map<string, Array<{ propertyId: string; pct: number }>>()

  for (const po of allPropertyOwners) {
    const list = ownerProperties.get(po.ownerId) ?? []
    list.push({ propertyId: po.propertyId, pct: po.ownershipPct })
    ownerProperties.set(po.ownerId, list)
  }

  return allOwners
    .map((owner) => {
      const ownerProps = ownerProperties.get(owner.id) ?? []

      let shareIncome = 0
      let shareCharges = 0

      for (const po of ownerProps) {
        const report = propReports.find((r) => r.propertyId === po.propertyId)
        if (report) {
          const pct = po.pct / 100
          shareIncome += report.paidRent * pct
          shareCharges += report.totalCharges * pct
        }
      }

      return {
        ownerId: owner.id,
        ownerName: `${owner.firstName} ${owner.lastName}`,
        ownershipPct: ownerProps.reduce((s, p) => s + p.pct, 0),
        propertiesCount: ownerProps.length,
        shareIncome: Math.round(shareIncome),
        shareCharges: Math.round(shareCharges),
        shareNet: Math.round(shareIncome - shareCharges),
      }
    })
    .filter((o) => o.propertiesCount > 0)
}

export async function getCategoryBreakdown(year: number): Promise<CategoryBreakdown[]> {
  const db = getDb()
  const { start, end } = yearRange(year)

  const rows = await db
    .select({
      category: charges.category,
      total: sql<number>`coalesce(sum(${charges.amount}), 0)`,
      deductible: sql<number>`coalesce(sum(case when ${charges.isDeductible} = 1 then ${charges.amount} else 0 end), 0)`,
      count: sql<number>`count(*)`,
    })
    .from(charges)
    .where(and(gte(charges.date, start), lte(charges.date, end)))
    .groupBy(charges.category)
    .orderBy(desc(sql`coalesce(sum(${charges.amount}), 0)`))

  return rows.map((r) => ({
    category: r.category,
    total: Number(r.total),
    deductible: Number(r.deductible),
    count: Number(r.count),
  }))
}

export async function getTaxReport(year: number): Promise<TaxReport> {
  const propReports = await getPropertyReports(year)
  const db = getDb()
  const { start, end } = yearRange(year)

  const propertyDetails: TaxReport['properties'] = []

  for (const pr of propReports) {
    const propCharges = await db
      .select({
        category: charges.category,
        amount: sql<number>`coalesce(sum(${charges.amount}), 0)`,
      })
      .from(charges)
      .where(
        and(
          eq(charges.propertyId, pr.propertyId),
          eq(charges.isDeductible, true),
          gte(charges.date, start),
          lte(charges.date, end),
        ),
      )
      .groupBy(charges.category)

    const grossRent = pr.paidRent
    const deductibleCharges = pr.deductibleCharges

    propertyDetails.push({
      name: pr.propertyName,
      address: pr.address,
      grossRent,
      deductibleCharges,
      netTaxable: Math.max(0, grossRent - deductibleCharges),
      chargeDetails: propCharges.map((c) => ({
        category: c.category,
        amount: Number(c.amount),
      })),
    })
  }

  const totals = propertyDetails.reduce(
    (acc, p) => ({
      grossRent: acc.grossRent + p.grossRent,
      totalDeductible: acc.totalDeductible + p.deductibleCharges,
      netTaxable: acc.netTaxable + p.netTaxable,
    }),
    { grossRent: 0, totalDeductible: 0, netTaxable: 0 },
  )

  return { year, properties: propertyDetails, totals }
}

export function generateCsv(report: TaxReport): string {
  const lines: string[] = []
  lines.push('Propriété,Adresse,Revenu brut,Charges déductibles,Revenu net imposable')
  for (const p of report.properties) {
    lines.push(
      [
        `"${p.name}"`,
        `"${p.address}"`,
        (p.grossRent / 100).toFixed(2),
        (p.deductibleCharges / 100).toFixed(2),
        (p.netTaxable / 100).toFixed(2),
      ].join(','),
    )
  }
  lines.push(
    [
      'TOTAL',
      '',
      (report.totals.grossRent / 100).toFixed(2),
      (report.totals.totalDeductible / 100).toFixed(2),
      (report.totals.netTaxable / 100).toFixed(2),
    ].join(','),
  )
  return lines.join('\n')
}

export async function getAvailableYears(): Promise<number[]> {
  const db = getDb()
  const rows = await db
    .selectDistinct({ year: rentPayments.periodYear })
    .from(rentPayments)
    .orderBy(desc(rentPayments.periodYear))
  return rows.map((r) => r.year).filter((y): y is number => y !== null)
}
