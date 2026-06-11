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
import { and, eq, gte, lte } from 'drizzle-orm'

export interface CompteDeResultat {
  produits: Array<{ label: string; montant: number }>
  chargesList: Array<{ label: string; montant: number }>
  totalProduits: number
  totalCharges: number
  resultatNet: number
}

export interface SimplifiedBilan {
  actif: Array<{ label: string; montant: number }>
  passif: Array<{ label: string; montant: number }>
  totalActif: number
  totalPassif: number
}

export interface MemberDistribution {
  memberName: string
  ownershipPct: number
  shareResult: number
}

export interface BilanComptable {
  year: number
  owner: {
    id: string
    name: string
    type: string
    capitalSocial: number | null
  }
  compteDeResultat: CompteDeResultat
  bilan: SimplifiedBilan
  memberDistribution: MemberDistribution[]
  propertyDetails: Array<{
    propertyName: string
    address: string
    grossRent: number
    totalCharges: number
    netResult: number
    chargeBreakdown: Array<{ category: string; amount: number }>
  }>
}

function yearRange(year: number): { start: Date; end: Date } {
  return {
    start: new Date(year, 0, 1),
    end: new Date(year, 11, 31, 23, 59, 59),
  }
}

const CHARGE_LABEL_MAP: Record<string, string> = {
  electricity: 'Électricité',
  gas: 'Gaz',
  water: 'Eau',
  internet: 'Internet',
  insurance: 'Assurance PNO / LMR',
  property_tax: 'Taxe foncière',
  housing_tax: "Taxe d'habitation / CFE",
  copropriety_fees: 'Charges de copropriété',
  maintenance: 'Entretien / Maintenance',
  repair: 'Réparations',
  management_fees: 'Honoraires de gestion',
  dpe: 'Diagnostics immobiliers',
  other: 'Autres charges',
}

export async function getBilanComptable(year: number, ownerId: string): Promise<BilanComptable> {
  const db = getDb()
  const { start, end } = yearRange(year)

  const [owner] = await db.select().from(owners).where(eq(owners.id, ownerId)).limit(1)
  if (!owner) throw new Error('Propriétaire introuvable')

  const allPropertyOwners = await db.select().from(propertyOwners)
  const ownerProps = allPropertyOwners.filter((po) => po.ownerId === ownerId)

  const propertyIds = ownerProps.map((po) => po.propertyId)
  const ownershipMap = new Map(ownerProps.map((po) => [po.propertyId, po.ownershipPct]))

  const allLeases = await db.select().from(leases)
  const leasePropertyMap = new Map(allLeases.map((l) => [l.id, l.propertyId]))

  const yearPayments = await db.select().from(rentPayments).where(eq(rentPayments.periodYear, year))
  const yearCharges = await db
    .select()
    .from(charges)
    .where(and(gte(charges.date, start), lte(charges.date, end)))

  const allSciMembers = await db.select().from(sciMembers).where(eq(sciMembers.sciId, ownerId))

  const propertyRentByProp = new Map<string, number>()
  for (const p of yearPayments) {
    const propId = leasePropertyMap.get(p.leaseId)
    if (propId && propertyIds.includes(propId)) {
      propertyRentByProp.set(propId, (propertyRentByProp.get(propId) ?? 0) + p.amountPaid)
    }
  }

  const propertyChargesByProp = new Map<
    string,
    Array<{ category: string; amount: number; isDeductible: boolean }>
  >()
  for (const c of yearCharges) {
    if (propertyIds.includes(c.propertyId)) {
      const list = propertyChargesByProp.get(c.propertyId) ?? []
      list.push({ category: c.category, amount: c.amount, isDeductible: c.isDeductible })
      propertyChargesByProp.set(c.propertyId, list)
    }
  }

  const allProps = await db.select().from(properties)

  let totalGrossRent = 0
  const chargeCategoryTotals = new Map<string, number>()
  const propertyDetails: BilanComptable['propertyDetails'] = []

  for (const propId of propertyIds) {
    const prop = allProps.find((p) => p.id === propId)
    if (!prop) continue

    const pct = (ownershipMap.get(propId) ?? 100) / 100
    const grossRent = Math.round((propertyRentByProp.get(propId) ?? 0) * pct)
    const propCharges = propertyChargesByProp.get(propId) ?? []

    const propDeductible = Math.round(
      propCharges.filter((c) => c.isDeductible).reduce((s, c) => s + c.amount, 0) * pct,
    )

    const breakdown = new Map<string, number>()
    for (const c of propCharges) {
      if (c.isDeductible) {
        const existing = breakdown.get(c.category) ?? 0
        breakdown.set(c.category, existing + Math.round(c.amount * pct))
      }
    }

    totalGrossRent += grossRent

    for (const [cat, amt] of breakdown) {
      chargeCategoryTotals.set(cat, (chargeCategoryTotals.get(cat) ?? 0) + amt)
    }

    propertyDetails.push({
      propertyName: prop.name,
      address: `${prop.address}, ${prop.postalCode} ${prop.city}`,
      grossRent,
      totalCharges: propDeductible,
      netResult: grossRent - propDeductible,
      chargeBreakdown: [...breakdown.entries()].map(([category, amount]) => ({ category, amount })),
    })
  }

  const totalLateFees = Math.round(
    yearPayments
      .filter((p) => {
        const propId = leasePropertyMap.get(p.leaseId)
        return propId && propertyIds.includes(propId)
      })
      .reduce((s, p) => s + (p.lateFee ?? 0), 0),
  )

  const produits = [
    { label: 'Loyers encaissés', montant: totalGrossRent },
    { label: 'Pénalités de retard', montant: totalLateFees },
  ]

  const chargesList = [...chargeCategoryTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([cat, montant]) => ({
      label: CHARGE_LABEL_MAP[cat] ?? cat,
      montant,
    }))

  const totalProduits = produits.reduce((s, p) => s + p.montant, 0)
  const totalChargesSum = chargesList.reduce((s, c) => s + c.montant, 0)
  const resultatNet = totalProduits - totalChargesSum

  const compteDeResultat: CompteDeResultat = {
    produits,
    chargesList,
    totalProduits,
    totalCharges: totalChargesSum,
    resultatNet,
  }

  const depositsCollected = allLeases
    .filter((l) => {
      const propId = l.propertyId
      return propertyIds.includes(propId) && l.depositAmount
    })
    .reduce((s, l) => s + (l.depositAmount ?? 0), 0)

  const capitalSocial = owner.capitalSocial ?? 0
  const resultatCumule = resultatNet

  const actif = [{ label: 'Dépôts de garantie détenus', montant: depositsCollected }]

  const passif = [
    { label: 'Capital social', montant: capitalSocial },
    { label: "Résultat de l'exercice", montant: Math.max(0, resultatCumule) },
  ]
  if (resultatCumule < 0) {
    passif.push({ label: "Déficit de l'exercice", montant: Math.abs(resultatCumule) })
  }

  const bilan: SimplifiedBilan = {
    actif,
    passif,
    totalActif: actif.reduce((s, a) => s + a.montant, 0),
    totalPassif: passif.reduce((s, p) => s + p.montant, 0),
  }

  const memberDistribution: MemberDistribution[] =
    owner.type === 'sci' || owner.type === 'indivision'
      ? allSciMembers.map((m) => ({
          memberName: m.memberName,
          ownershipPct: m.ownershipPct ?? 0,
          shareResult: Math.round((resultatNet * (m.ownershipPct ?? 0)) / 100),
        }))
      : []

  return {
    year,
    owner: {
      id: owner.id,
      name: owner.name,
      type: owner.type,
      capitalSocial: owner.capitalSocial,
    },
    compteDeResultat,
    bilan,
    memberDistribution,
    propertyDetails,
  }
}

export async function getOwnersWithProperties(): Promise<
  Array<{ id: string; name: string; type: string }>
> {
  const db = getDb()
  const allOwners = await db.select().from(owners)
  const allPropertyOwners = await db.select().from(propertyOwners)

  const ownerPropCount = new Map<string, number>()
  for (const po of allPropertyOwners) {
    ownerPropCount.set(po.ownerId, (ownerPropCount.get(po.ownerId) ?? 0) + 1)
  }

  return allOwners
    .filter((o) => (ownerPropCount.get(o.id) ?? 0) > 0)
    .map((o) => ({ id: o.id, name: o.name, type: o.type }))
}
