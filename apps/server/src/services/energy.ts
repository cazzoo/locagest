import { getDb } from '@locagest/db'
import { documents, properties } from '@locagest/db/schema'
import { eq } from 'drizzle-orm'

export interface EnergyProperty {
  propertyId: string
  propertyName: string
  address: string
  city: string
  postalCode: string
  dpeClass: string | null
  gasEmissionClass: string | null
  dpeDate: Date | null
  buildingYear: number | null
  surfaceM2: number | null
  status: 'compliant' | 'at_risk' | 'critical' | 'unknown'
  loiClimatDeadline: string | null
  monthsUntilDeadline: number | null
  renovationUrgency: 'none' | 'low' | 'high' | 'critical'
}

export interface EnergySummary {
  total: number
  compliant: number
  atRisk: number
  critical: number
  unknown: number
  properties: EnergyProperty[]
}

const LOI_CLIMAT_DATES: Record<string, string> = {
  G: '2025-01-01',
  F: '2028-01-01',
  E: '2034-01-01',
}

export async function getEnergySummary(): Promise<EnergySummary> {
  const db = getDb()
  const allProperties = await db.select().from(properties).orderBy(properties.name)

  const dpeDocs = await db
    .select()
    .from(documents)
    .where(eq(documents.category, 'dpe'))

  const latestDpeByProperty = new Map<string, Date>()
  for (const doc of dpeDocs) {
    const existing = latestDpeByProperty.get(doc.entityId)
    if (!existing || (doc.createdAt && existing && doc.createdAt > existing)) {
      if (doc.createdAt) latestDpeByProperty.set(doc.entityId, doc.createdAt)
    }
  }

  const items: EnergyProperty[] = allProperties.map((p) => {
    const dpe = p.dpeClass
    const status: EnergyProperty['status'] =
      !dpe ? 'unknown' :
      ['A', 'B', 'C', 'D'].includes(dpe) ? 'compliant' :
      dpe === 'E' ? 'at_risk' :
      ['F', 'G'].includes(dpe) ? 'critical' : 'unknown'

    const deadlineStr = dpe ? LOI_CLIMAT_DATES[dpe] ?? null : null
    const deadline = deadlineStr ? new Date(deadlineStr) : null
    const now = new Date()
    const monthsUntil = deadline
      ? Math.round((deadline.getTime() - now.getTime()) / (30 * 24 * 60 * 60 * 1000))
      : null

    const renovationUrgency: EnergyProperty['renovationUrgency'] =
      status === 'critical' && dpe === 'G' ? 'critical' :
      status === 'critical' && dpe === 'F' ? 'high' :
      status === 'at_risk' ? 'low' : 'none'

    return {
      propertyId: p.id,
      propertyName: p.name,
      address: p.address,
      city: p.city,
      postalCode: p.postalCode,
      dpeClass: dpe,
      gasEmissionClass: p.gasEmissionClass ?? null,
      dpeDate: latestDpeByProperty.get(p.id) ?? p.dpeDate ?? null,
      buildingYear: p.buildingYear ? Number(p.buildingYear) : null,
      surfaceM2: p.surfaceM2 ? Number(p.surfaceM2) : null,
      status,
      loiClimatDeadline: deadlineStr,
      monthsUntilDeadline: monthsUntil,
      renovationUrgency,
    }
  })

  items.sort((a, b) => {
    const order = { critical: 0, at_risk: 1, unknown: 2, compliant: 3 }
    return order[a.status] - order[b.status]
  })

  return {
    total: items.length,
    compliant: items.filter((i) => i.status === 'compliant').length,
    atRisk: items.filter((i) => i.status === 'at_risk').length,
    critical: items.filter((i) => i.status === 'critical').length,
    unknown: items.filter((i) => i.status === 'unknown').length,
    properties: items,
  }
}
