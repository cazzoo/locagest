import { getDb } from '@locagest/db'
import { documents, properties } from '@locagest/db/schema'
import { eq } from 'drizzle-orm'

export type ComplianceCategory =
  | 'dpe'
  | 'gas_certificate'
  | 'electric_certificate'
  | 'amiante'
  | 'plomb'
  | 'ernt'
  | 'erp'
  | 'insurance'
  | 'insurance_policy'

export interface ComplianceItem {
  propertyId: string
  propertyName: string
  category: ComplianceCategory
  categoryLabel: string
  status: 'valid' | 'expiring' | 'expired' | 'missing'
  expiryDate: Date | null
  documentId: string | null
  daysUntilExpiry: number | null
}

export interface ComplianceSummary {
  total: number
  valid: number
  expiring: number
  expired: number
  missing: number
  items: ComplianceItem[]
}

const CATEGORY_LABELS: Record<ComplianceCategory, string> = {
  dpe: 'DPE',
  gas_certificate: 'Diagnostic gaz',
  electric_certificate: 'Diagnostic électricité',
  amiante: 'Diagnostic amiante',
  plomb: 'Diagnostic plomb (ERNT)',
  ernt: 'État des risques naturels',
  erp: 'État des risques (ERP)',
  insurance: 'Assurance PNO',
  insurance_policy: "Police d'assurance",
}

const MANDATORY_CATEGORIES: ComplianceCategory[] = [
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

export async function getComplianceSummary(monthsAhead = 3): Promise<ComplianceSummary> {
  const db = getDb()
  const now = new Date()

  const allProperties = await db
    .select({ id: properties.id, name: properties.name, buildingYear: properties.buildingYear })
    .from(properties)

  const propertyMap = new Map(allProperties.map((p) => [p.id, p]))

  const complianceDocs = await db
    .select()
    .from(documents)
    .where(eq(documents.entityType, 'property'))

  const byProperty = new Map<string, Map<ComplianceCategory, typeof documents.$inferSelect>>()
  for (const doc of complianceDocs) {
    if (!MANDATORY_CATEGORIES.includes(doc.category as ComplianceCategory)) continue
    const propId = doc.entityId
    if (!byProperty.has(propId)) byProperty.set(propId, new Map())
    const existing = byProperty.get(propId)?.get(doc.category as ComplianceCategory)
    if (
      !existing ||
      (doc.expiryDate && existing.expiryDate && doc.expiryDate > existing.expiryDate)
    ) {
      byProperty.get(propId)?.set(doc.category as ComplianceCategory, doc)
    }
  }

  const items: ComplianceItem[] = []
  for (const [propertyId, propName] of propertyMap.entries()) {
    const propDocs = byProperty.get(propertyId) ?? new Map()
    const buildingYear = propertyMap.get(propertyId)?.buildingYear

    for (const category of MANDATORY_CATEGORIES) {
      if (category === 'amiante' && buildingYear && buildingYear >= 1997) continue

      const doc = propDocs.get(category)
      if (!doc) {
        items.push({
          propertyId,
          propertyName: propName.name,
          category,
          categoryLabel: CATEGORY_LABELS[category],
          status: 'missing',
          expiryDate: null,
          documentId: null,
          daysUntilExpiry: null,
        })
        continue
      }

      if (!doc.expiryDate) {
        items.push({
          propertyId,
          propertyName: propName.name,
          category,
          categoryLabel: CATEGORY_LABELS[category],
          status: 'valid',
          expiryDate: null,
          documentId: doc.id,
          daysUntilExpiry: null,
        })
        continue
      }

      const msUntilExpiry = doc.expiryDate.getTime() - now.getTime()
      const daysUntilExpiry = Math.ceil(msUntilExpiry / (24 * 60 * 60 * 1000))

      let status: ComplianceItem['status']
      if (daysUntilExpiry < 0) status = 'expired'
      else if (daysUntilExpiry <= 90) status = 'expiring'
      else status = 'valid'

      if (status !== 'valid' || daysUntilExpiry <= monthsAhead * 30) {
        items.push({
          propertyId,
          propertyName: propName.name,
          category,
          categoryLabel: CATEGORY_LABELS[category],
          status,
          expiryDate: doc.expiryDate,
          documentId: doc.id,
          daysUntilExpiry,
        })
      }
    }
  }

  items.sort((a, b) => {
    const order = { expired: 0, expiring: 1, missing: 2, valid: 3 }
    if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status]
    return (a.daysUntilExpiry ?? 9999) - (b.daysUntilExpiry ?? 9999)
  })

  return {
    total: items.length,
    valid: items.filter((i) => i.status === 'valid').length,
    expiring: items.filter((i) => i.status === 'expiring').length,
    expired: items.filter((i) => i.status === 'expired').length,
    missing: items.filter((i) => i.status === 'missing').length,
    items,
  }
}

export interface ComplianceDeadline {
  id: string
  date: string
  category: ComplianceCategory
  categoryLabel: string
  propertyName: string
  propertyId: string
  status: 'expiring' | 'expired'
  daysUntilExpiry: number
}

export async function getUpcomingComplianceDeadlines(
  monthsAhead = 3,
): Promise<ComplianceDeadline[]> {
  const summary = await getComplianceSummary(monthsAhead)
  return summary.items
    .filter(
      (i): i is ComplianceItem & { expiryDate: Date; daysUntilExpiry: number } =>
        (i.status === 'expiring' || i.status === 'expired') &&
        i.expiryDate !== null &&
        i.daysUntilExpiry !== null,
    )
    .map((i) => ({
      id: `compliance-${i.propertyId}-${i.category}`,
      date: i.expiryDate.toISOString().slice(0, 10),
      category: i.category,
      categoryLabel: i.categoryLabel,
      propertyName: i.propertyName,
      propertyId: i.propertyId,
      status: i.status,
      daysUntilExpiry: i.daysUntilExpiry ?? 0,
    }))
}
