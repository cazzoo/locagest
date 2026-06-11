import { getDb } from '@locagest/db'
import {
  charges,
  leases,
  owners,
  properties,
  propertyOwners,
  rentPayments,
  sciMembers,
} from '@locagest/db/schema'
import {
  DEDUCTIBLE_CHARGE_CATEGORIES,
  MICRO_FONCIER_ABATTEMENT_PCT,
  MICRO_FONCIER_THRESHOLD_CENTS,
  TAX_REGIME_LABELS,
  type TaxRegime,
} from '@locagest/shared'
import { and, eq, gte, lte } from 'drizzle-orm'

export interface OwnerTaxSummary {
  ownerId: string
  ownerName: string
  ownerType: string
  regime: TaxRegime
  regimeLabel: string
  grossRentalIncome: number
  deductibleCharges: number
  netTaxableIncome: number
  microFoncierAbattement: number
  microFoncierNetTaxable: number
  optimalRegime: TaxRegime
  optimalRegimeLabel: string
  optimalNetTaxable: number
  savingsVsCurrent: number
  properties: Array<{
    propertyId: string
    propertyName: string
    address: string
    grossRent: number
    deductibleCharges: number
    netTaxable: number
    chargeBreakdown: Array<{ category: string; amount: number }>
  }>
  sciMembers?: Array<{
    memberName: string
    ownershipPct: number
    shareIncome: number
    shareCharges: number
    shareNetTaxable: number
  }>
}

export interface TaxOptimization {
  year: number
  owners: OwnerTaxSummary[]
  totals: {
    grossRentalIncome: number
    totalDeductibleCharges: number
    totalNetTaxable: number
    totalMicroFoncierNet: number
    totalOptimizedNet: number
    totalSavings: number
  }
  suggestions: TaxSuggestion[]
}

export interface TaxSuggestion {
  type: 'regime_change' | 'missing_deduction' | 'charge_category' | 'sci_optimization'
  priority: 'high' | 'medium' | 'low'
  message: string
  details: string
  potentialSaving: number
}

function yearRange(year: number): { start: Date; end: Date } {
  return {
    start: new Date(year, 0, 1),
    end: new Date(year, 11, 31, 23, 59, 59),
  }
}

function detectRegime(ownerType: string, totalGrossRent: number): TaxRegime {
  if (ownerType === 'sci') return 'sci_ir'
  if (ownerType === 'company') return 'sci_is'
  if (totalGrossRent < MICRO_FONCIER_THRESHOLD_CENTS) return 'micro_foncier'
  return 'reel'
}

function computeMicroFoncierNet(grossRent: number): number {
  const abattement = Math.round((grossRent * MICRO_FONCIER_ABATTEMENT_PCT) / 100)
  return Math.max(0, grossRent - abattement)
}

function computeOptimalRegime(
  ownerType: string,
  grossRent: number,
  deductibleCharges: number,
): { regime: TaxRegime; netTaxable: number } {
  if (ownerType === 'sci' || ownerType === 'company') {
    const reelNet = Math.max(0, grossRent - deductibleCharges)
    return { regime: ownerType === 'sci' ? 'sci_ir' : 'sci_is', netTaxable: reelNet }
  }

  const reelNet = Math.max(0, grossRent - deductibleCharges)
  const microNet = computeMicroFoncierNet(grossRent)

  if (grossRent >= MICRO_FONCIER_THRESHOLD_CENTS) {
    return { regime: 'reel', netTaxable: reelNet }
  }

  return microNet <= reelNet
    ? { regime: 'micro_foncier', netTaxable: microNet }
    : { regime: 'reel', netTaxable: reelNet }
}

function findMissingDeductions(
  chargeBreakdown: Array<{ category: string; amount: number }>,
): string[] {
  const existingCategories = new Set(chargeBreakdown.map((c) => c.category))
  return DEDUCTIBLE_CHARGE_CATEGORIES.filter((c) => !existingCategories.has(c))
}

export async function getTaxOptimization(year: number): Promise<TaxOptimization> {
  const db = getDb()
  const { start, end } = yearRange(year)

  const allOwners = await db.select().from(owners)
  const allProperties = await db.select().from(properties)
  const allLeases = await db.select().from(leases)
  const allPropertyOwners = await db.select().from(propertyOwners)
  const allSciMembers = await db.select().from(sciMembers)

  const yearPayments = await db.select().from(rentPayments).where(eq(rentPayments.periodYear, year))

  const yearCharges = await db
    .select()
    .from(charges)
    .where(and(gte(charges.date, start), lte(charges.date, end)))

  const leasePropertyMap = new Map(allLeases.map((l) => [l.id, l.propertyId]))

  const propertyPayments = new Map<string, number>()
  for (const p of yearPayments) {
    const propId = leasePropertyMap.get(p.leaseId)
    if (propId) {
      propertyPayments.set(propId, (propertyPayments.get(propId) ?? 0) + p.amountPaid)
    }
  }

  const propertyCharges = new Map<
    string,
    Array<{ category: string; amount: number; isDeductible: boolean }>
  >()
  for (const c of yearCharges) {
    const list = propertyCharges.get(c.propertyId) ?? []
    list.push({ category: c.category, amount: c.amount, isDeductible: c.isDeductible })
    propertyCharges.set(c.propertyId, list)
  }

  const ownerPropertiesMap = new Map<string, Array<{ propertyId: string; pct: number }>>()
  for (const po of allPropertyOwners) {
    const list = ownerPropertiesMap.get(po.ownerId) ?? []
    list.push({ propertyId: po.propertyId, pct: po.ownershipPct })
    ownerPropertiesMap.set(po.ownerId, list)
  }

  const ownerSummaries: OwnerTaxSummary[] = []
  const suggestions: TaxSuggestion[] = []

  for (const owner of allOwners) {
    const ownerProps = ownerPropertiesMap.get(owner.id)
    if (!ownerProps || ownerProps.length === 0) continue

    const propertyDetails: OwnerTaxSummary['properties'] = []
    let totalGrossRent = 0
    let totalDeductibleCharges = 0
    const allMissingDeductions = new Set<string>()

    for (const op of ownerProps) {
      const prop = allProperties.find((p) => p.id === op.propertyId)
      if (!prop) continue

      const pct = op.pct / 100
      const grossRent = Math.round((propertyPayments.get(prop.id) ?? 0) * pct)

      const propChargeList = propertyCharges.get(prop.id) ?? []
      const deductibleCharges = Math.round(
        propChargeList.filter((c) => c.isDeductible).reduce((s, c) => s + c.amount, 0) * pct,
      )

      const chargeBreakdown: Array<{ category: string; amount: number }> = []
      const categoryMap = new Map<string, number>()
      for (const c of propChargeList.filter((c) => c.isDeductible)) {
        const existing = categoryMap.get(c.category) ?? 0
        categoryMap.set(c.category, existing + Math.round(c.amount * pct))
      }
      for (const [category, amount] of categoryMap) {
        chargeBreakdown.push({ category, amount })
      }

      const missing = findMissingDeductions(chargeBreakdown)
      for (const m of missing) allMissingDeductions.add(m)

      totalGrossRent += grossRent
      totalDeductibleCharges += deductibleCharges

      propertyDetails.push({
        propertyId: prop.id,
        propertyName: prop.name,
        address: `${prop.address}, ${prop.postalCode} ${prop.city}`,
        grossRent,
        deductibleCharges,
        netTaxable: Math.max(0, grossRent - deductibleCharges),
        chargeBreakdown,
      })
    }

    const regime = detectRegime(owner.type, totalGrossRent)
    const microNet = computeMicroFoncierNet(totalGrossRent)
    const reelNet = Math.max(0, totalGrossRent - totalDeductibleCharges)
    const currentNetTaxable = regime === 'micro_foncier' ? microNet : reelNet
    const optimal = computeOptimalRegime(owner.type, totalGrossRent, totalDeductibleCharges)

    const sciMemberList =
      owner.type === 'sci'
        ? allSciMembers
            .filter((m) => m.sciId === owner.id)
            .map((m) => ({
              memberName: m.memberName,
              ownershipPct: m.ownershipPct ?? 0,
              shareIncome: Math.round((totalGrossRent * (m.ownershipPct ?? 0)) / 100),
              shareCharges: Math.round((totalDeductibleCharges * (m.ownershipPct ?? 0)) / 100),
              shareNetTaxable: Math.round((currentNetTaxable * (m.ownershipPct ?? 0)) / 100),
            }))
        : undefined

    if (optimal.regime !== regime && owner.type !== 'sci' && owner.type !== 'company') {
      suggestions.push({
        type: 'regime_change',
        priority: 'high',
        message: `${owner.name} : passer du régime ${TAX_REGIME_LABELS[regime]} au régime ${TAX_REGIME_LABELS[optimal.regime]}`,
        details: `Le régime ${TAX_REGIME_LABELS[optimal.regime]} permettrait de réduire le revenu net imposable de ${formatCents(currentNetTaxable)} à ${formatCents(optimal.netTaxable)}.`,
        potentialSaving: Math.max(0, currentNetTaxable - optimal.netTaxable),
      })
    }

    if (allMissingDeductions.size > 0) {
      suggestions.push({
        type: 'missing_deduction',
        priority: 'medium',
        message: `${owner.name} : catégories de charges déductibles non utilisées`,
        details: `Catégories manquantes : ${[...allMissingDeductions].join(', ')}. Ajouter ces charges si applicables pourrait réduire le revenu imposable.`,
        potentialSaving: 0,
      })
    }

    if (owner.type === 'sci' && sciMemberList && sciMemberList.length > 1) {
      const topMember = sciMemberList.reduce((a, b) => (a.ownershipPct > b.ownershipPct ? a : b))
      if (topMember.ownershipPct > 50) {
        suggestions.push({
          type: 'sci_optimization',
          priority: 'low',
          message: `${owner.name} : répartition des parts déséquilibrée`,
          details: `${topMember.memberName} détient ${topMember.ownershipPct}% des parts. Une rééquilibration pourrait optimiser la répartition des revenus fonciers entre associés.`,
          potentialSaving: 0,
        })
      }
    }

    ownerSummaries.push({
      ownerId: owner.id,
      ownerName: owner.name,
      ownerType: owner.type,
      regime,
      regimeLabel: TAX_REGIME_LABELS[regime],
      grossRentalIncome: totalGrossRent,
      deductibleCharges: totalDeductibleCharges,
      netTaxableIncome: currentNetTaxable,
      microFoncierAbattement: regime === 'micro_foncier' ? totalGrossRent - microNet : 0,
      microFoncierNetTaxable: microNet,
      optimalRegime: optimal.regime,
      optimalRegimeLabel: TAX_REGIME_LABELS[optimal.regime],
      optimalNetTaxable: optimal.netTaxable,
      savingsVsCurrent: Math.max(0, currentNetTaxable - optimal.netTaxable),
      properties: propertyDetails,
      sciMembers: sciMemberList,
    })
  }

  const totals = ownerSummaries.reduce(
    (acc, o) => ({
      grossRentalIncome: acc.grossRentalIncome + o.grossRentalIncome,
      totalDeductibleCharges: acc.totalDeductibleCharges + o.deductibleCharges,
      totalNetTaxable: acc.totalNetTaxable + o.netTaxableIncome,
      totalMicroFoncierNet: acc.totalMicroFoncierNet + o.microFoncierNetTaxable,
      totalOptimizedNet: acc.totalOptimizedNet + o.optimalNetTaxable,
      totalSavings: acc.totalSavings + o.savingsVsCurrent,
    }),
    {
      grossRentalIncome: 0,
      totalDeductibleCharges: 0,
      totalNetTaxable: 0,
      totalMicroFoncierNet: 0,
      totalOptimizedNet: 0,
      totalSavings: 0,
    },
  )

  return { year, owners: ownerSummaries, totals, suggestions }
}

function formatCents(cents: number): string {
  return `${(cents / 100).toFixed(2)} €`
}
