import { getDb } from '@locagest/db'
import { documents, leases, owners, properties, tenants } from '@locagest/db/schema'
import { like, or } from 'drizzle-orm'

export interface SearchResult {
  type: string
  id: string
  label: string
  sublabel: string | null
  url: string
}

const SEARCH_LIMIT = 5

export async function globalSearch(query: string): Promise<SearchResult[]> {
  if (!query || query.trim().length < 2) return []
  const term = `%${query.trim()}%`
  const results: SearchResult[] = []

  const db = getDb()

  const ownerRows = await db
    .select({
      id: owners.id,
      firstName: owners.firstName,
      lastName: owners.lastName,
      email: owners.email,
    })
    .from(owners)
    .where(or(like(owners.firstName, term), like(owners.lastName, term), like(owners.email, term)))
    .limit(SEARCH_LIMIT)

  for (const o of ownerRows) {
    results.push({
      type: 'owner',
      id: o.id,
      label: `${o.firstName} ${o.lastName}`,
      sublabel: o.email,
      url: `/owners/${o.id}`,
    })
  }

  const propRows = await db
    .select({
      id: properties.id,
      name: properties.name,
      city: properties.city,
      postalCode: properties.postalCode,
    })
    .from(properties)
    .where(
      or(like(properties.name, term), like(properties.address, term), like(properties.city, term)),
    )
    .limit(SEARCH_LIMIT)

  for (const p of propRows) {
    results.push({
      type: 'property',
      id: p.id,
      label: p.name,
      sublabel: `${p.postalCode} ${p.city}`,
      url: `/properties/${p.id}`,
    })
  }

  const tenantRows = await db
    .select({
      id: tenants.id,
      firstName: tenants.firstName,
      lastName: tenants.lastName,
      email: tenants.email,
    })
    .from(tenants)
    .where(
      or(like(tenants.firstName, term), like(tenants.lastName, term), like(tenants.email, term)),
    )
    .limit(SEARCH_LIMIT)

  for (const t of tenantRows) {
    results.push({
      type: 'tenant',
      id: t.id,
      label: `${t.firstName} ${t.lastName}`,
      sublabel: t.email,
      url: `/tenants/${t.id}`,
    })
  }

  const leaseRows = await db
    .select({ id: leases.id, type: leases.type, status: leases.status })
    .from(leases)
    .where(like(leases.id, term))
    .limit(SEARCH_LIMIT)

  for (const l of leaseRows) {
    results.push({
      type: 'lease',
      id: l.id,
      label: `Bail ${l.type}`,
      sublabel: l.status,
      url: `/leases/${l.id}`,
    })
  }

  const docRows = await db
    .select({ id: documents.id, label: documents.label, category: documents.category })
    .from(documents)
    .where(or(like(documents.label, term), like(documents.category, term)))
    .limit(SEARCH_LIMIT)

  for (const d of docRows) {
    results.push({
      type: 'document',
      id: d.id,
      label: d.label,
      sublabel: d.category,
      url: '/documents',
    })
  }

  return results
}
