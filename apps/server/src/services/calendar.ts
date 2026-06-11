import { getDb } from '@locagest/db'
import { documents, leases, rentPayments, tenants } from '@locagest/db/schema'
import { and, between, eq } from 'drizzle-orm'

export type CalendarEvent = {
  id: string
  date: string
  type: 'lease_start' | 'lease_end' | 'rent_due' | 'document_expiry'
  label: string
  detail: string
  entityId: string
  entityType: 'lease' | 'payment' | 'document'
}

export async function getCalendarEvents(startDate: Date, endDate: Date): Promise<CalendarEvent[]> {
  const db = getDb()
  const events: CalendarEvent[] = []

  const startMs = startDate.getTime()
  const endMs = endDate.getTime()

  const activeLeases = await db.select().from(leases)
  const tenantMap = new Map<string, string>()
  for (const l of activeLeases) {
    const [t] = await db
      .select({ firstName: tenants.firstName, lastName: tenants.lastName })
      .from(tenants)
      .where(eq(tenants.id, l.tenantId))
      .limit(1)
    if (t) tenantMap.set(l.id, `${t.firstName} ${t.lastName}`)
  }

  for (const l of activeLeases) {
    const tenantName = tenantMap.get(l.id) ?? 'Locataire'
    if (l.startDate && l.startDate.getTime() >= startMs && l.startDate.getTime() <= endMs) {
      events.push({
        id: `lease-start-${l.id}`,
        date: l.startDate.toISOString().slice(0, 10),
        type: 'lease_start',
        label: `Début bail ${l.leaseRef ?? l.id.slice(0, 8)}`,
        detail: tenantName,
        entityId: l.id,
        entityType: 'lease',
      })
    }
    if (l.endDate && l.endDate.getTime() >= startMs && l.endDate.getTime() <= endMs) {
      events.push({
        id: `lease-end-${l.id}`,
        date: l.endDate.toISOString().slice(0, 10),
        type: 'lease_end',
        label: `Fin bail ${l.leaseRef ?? l.id.slice(0, 8)}`,
        detail: tenantName,
        entityId: l.id,
        entityType: 'lease',
      })
    }
  }

  const payments = await db
    .select()
    .from(rentPayments)
    .where(and(between(rentPayments.periodYear, startDate.getFullYear(), endDate.getFullYear())))

  for (const p of payments) {
    const dueDate = new Date(p.periodYear, p.periodMonth - 1, 5)
    if (dueDate.getTime() >= startMs && dueDate.getTime() <= endMs) {
      const lease = activeLeases.find((l) => l.id === p.leaseId)
      events.push({
        id: `rent-${p.id}`,
        date: dueDate.toISOString().slice(0, 10),
        type: 'rent_due',
        label: `Loyer ${p.periodMonth}/${p.periodYear}`,
        detail: lease?.leaseRef ?? p.leaseId.slice(0, 8),
        entityId: p.id,
        entityType: 'payment',
      })
    }
  }

  const expiringDocs = await db
    .select()
    .from(documents)
    .where(between(documents.expiryDate, startDate, endDate))

  for (const d of expiringDocs) {
    if (d.expiryDate) {
      events.push({
        id: `doc-expiry-${d.id}`,
        date: d.expiryDate.toISOString().slice(0, 10),
        type: 'document_expiry',
        label: `Expiration : ${d.name}`,
        detail: d.category,
        entityId: d.id,
        entityType: 'document',
      })
    }
  }

  events.sort((a, b) => a.date.localeCompare(b.date))
  return events
}
