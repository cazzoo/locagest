import { getDb } from '@locagest/db'
import { charges, leases, properties, propertyOwners, rentPayments } from '@locagest/db/schema'
import { and, eq, gte, lte, sql } from 'drizzle-orm'

export interface PropertyProjection {
  propertyId: string
  propertyName: string
  propertyType: string
  surfaceM2: number | null
  dpeClass: string | null
  currentRent: number
  currentCharges: number
  netIncome: number
  grossYield: number | null
  projectedRentYear1: number
  projectedRentYear3: number
  projectedRentYear5: number
  projectedNetYear1: number
  projectedNetYear3: number
  projectedNetYear5: number
  vacancyRiskMonths: number
  scenarioOptimistic: number
  scenarioPessimistic: number
}

export interface PortfolioProjection {
  properties: PropertyProjection[]
  portfolioTotals: {
    currentAnnualRent: number
    currentAnnualNet: number
    projectedAnnualRent3Y: number
    projectedAnnualNet3Y: number
    averageGrossYield: number | null
    totalVacancyRisk: number
  }
  irlAssumption: number
  chargeGrowthAssumption: number
}

const DEFAULT_IRL_RATE = 0.0334
const DEFAULT_CHARGE_GROWTH = 0.02
const DEFAULT_VACANCY_RISK_MONTHS = 1

export async function getPortfolioProjection(
  irlRate = DEFAULT_IRL_RATE,
  chargeGrowth = DEFAULT_CHARGE_GROWTH,
): Promise<PortfolioProjection> {
  const db = getDb()
  const now = new Date()
  const yearStart = new Date(now.getFullYear(), 0, 1)
  const yearEnd = new Date(now.getFullYear(), 11, 31)

  const allProperties = await db.select().from(properties).orderBy(properties.name)
  const activeLeases = await db
    .select()
    .from(leases)
    .where(eq(leases.status, 'active'))

  const yearCharges = await db
    .select({
      propertyId: charges.propertyId,
      total: sql<number>`coalesce(sum(${charges.amount}), 0)`,
    })
    .from(charges)
    .where(and(gte(charges.date, yearStart), lte(charges.date, yearEnd)))
    .groupBy(charges.propertyId)

  const chargeMap = new Map(yearCharges.map((c) => [c.propertyId, Number(c.total)]))

  const ownerLinks = await db.select().from(propertyOwners)
  const purchasePrices = new Map<string, number>()
  for (const link of ownerLinks) {
    if (link.purchasePrice) {
      const existing = purchasePrices.get(link.propertyId) ?? 0
      purchasePrices.set(link.propertyId, existing + Number(link.purchasePrice))
    }
  }

  const leaseByProperty = new Map<string, (typeof leases.$inferSelect)>()
  for (const l of activeLeases) {
    leaseByProperty.set(l.propertyId, l)
  }

  const projections: PropertyProjection[] = []

  for (const prop of allProperties) {
    const lease = leaseByProperty.get(prop.id)
    const monthlyRent = lease ? Number(lease.rentAmount) : 0
    const monthlyCharges = lease ? Number(lease.chargesAmount) : 0
    const annualCharges = chargeMap.get(prop.id) ?? 0
    const annualRent = monthlyRent * 12
    const annualNet = annualRent - annualCharges

    const purchasePrice = purchasePrices.get(prop.id) ?? null
    const grossYield = purchasePrice && purchasePrice > 0 ? (annualRent / purchasePrice) * 100 : null

    const rentY1 = Math.round(monthlyRent * 12 * (1 + irlRate))
    const rentY3 = Math.round(monthlyRent * 12 * Math.pow(1 + irlRate, 3))
    const rentY5 = Math.round(monthlyRent * 12 * Math.pow(1 + irlRate, 5))

    const chargesY1 = Math.round(annualCharges * (1 + chargeGrowth))
    const chargesY3 = Math.round(annualCharges * Math.pow(1 + chargeGrowth, 3))
    const chargesY5 = Math.round(annualCharges * Math.pow(1 + chargeGrowth, 5))

    const vacancyRisk = lease ? DEFAULT_VACANCY_RISK_MONTHS : 6

    const scenarioOptimistic = Math.round(rentY3 * 1.05 - chargesY3 * 0.95)
    const scenarioPessimistic = Math.round(rentY3 * 0.90 - chargesY3 * 1.10)

    projections.push({
      propertyId: prop.id,
      propertyName: prop.name,
      propertyType: prop.type,
      surfaceM2: prop.surfaceM2 ? Number(prop.surfaceM2) : null,
      dpeClass: prop.dpeClass ?? null,
      currentRent: annualRent,
      currentCharges: annualCharges,
      netIncome: annualNet,
      grossYield,
      projectedRentYear1: rentY1,
      projectedRentYear3: rentY3,
      projectedRentYear5: rentY5,
      projectedNetYear1: rentY1 - chargesY1,
      projectedNetYear3: rentY3 - chargesY3,
      projectedNetYear5: rentY5 - chargesY5,
      vacancyRiskMonths: vacancyRisk,
      scenarioOptimistic,
      scenarioPessimistic,
    })
  }

  const currentAnnualRent = projections.reduce((s, p) => s + p.currentRent, 0)
  const currentAnnualNet = projections.reduce((s, p) => s + p.netIncome, 0)
  const projectedAnnualRent3Y = projections.reduce((s, p) => s + p.projectedRentYear3, 0)
  const projectedAnnualNet3Y = projections.reduce((s, p) => s + p.projectedNetYear3, 0)
  const yieldsWithValues = projections.filter((p) => p.grossYield !== null).map((p) => p.grossYield!)
  const averageGrossYield = yieldsWithValues.length > 0
    ? yieldsWithValues.reduce((s, y) => s + y, 0) / yieldsWithValues.length
    : null
  const totalVacancyRisk = projections.reduce((s, p) => s + p.vacancyRiskMonths, 0)

  return {
    properties: projections,
    portfolioTotals: {
      currentAnnualRent,
      currentAnnualNet,
      projectedAnnualRent3Y,
      projectedAnnualNet3Y,
      averageGrossYield,
      totalVacancyRisk,
    },
    irlAssumption: irlRate,
    chargeGrowthAssumption: chargeGrowth,
  }
}
