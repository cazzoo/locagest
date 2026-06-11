import { getDb } from '@locagest/db'
import { charges, leases, properties, rentPayments, tenants } from '@locagest/db/schema'
import { and, eq, gte, lte, sql } from 'drizzle-orm'

export interface RegularisationLine {
  category: string
  description: string
  amount: number
  date: Date
}

export interface RegularisationResult {
  leaseId: string
  leaseRef: string | null
  property: { id: string; name: string; address: string }
  tenant: { id: string; name: string }
  year: number
  provisionTotal: number
  actualCharges: RegularisationLine[]
  actualTotal: number
  difference: number
  tenantOwes: number
  landlordOwes: number
}

/**
 * Compute annual charge régularisation for a lease.
 * Compares monthly provisions (from rent payments) vs actual charges.
 */
export async function computeRegularisation(
  leaseId: string,
  year: number,
): Promise<RegularisationResult | null> {
  const db = getDb()

  const [lease] = await db.select().from(leases).where(eq(leases.id, leaseId)).limit(1)
  if (!lease) return null

  const [property] = await db
    .select()
    .from(properties)
    .where(eq(properties.id, lease.propertyId))
    .limit(1)

  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, lease.tenantId)).limit(1)

  if (!property || !tenant) return null

  const paymentsInYear = await db
    .select()
    .from(rentPayments)
    .where(
      and(
        eq(rentPayments.leaseId, leaseId),
        gte(rentPayments.periodYear, year),
        lte(rentPayments.periodYear, year),
      ),
    )

  const provisionTotal = paymentsInYear.reduce((acc, p) => acc + (p.chargesAmount ?? 0), 0)

  const startDate = new Date(year, 0, 1).getTime()
  const endDate = new Date(year, 11, 31, 23, 59, 59).getTime()

  const actualChargesRows = await db
    .select()
    .from(charges)
    .where(
      and(
        eq(charges.propertyId, lease.propertyId),
        gte(charges.date, new Date(startDate)),
        lte(charges.date, new Date(endDate)),
      ),
    )

  const actualCharges: RegularisationLine[] = actualChargesRows.map((c) => ({
    category: c.category,
    description: c.description,
    amount: c.amount,
    date: c.date,
  }))

  const actualTotal = actualCharges.reduce((acc, c) => acc + c.amount, 0)
  const difference = actualTotal - provisionTotal

  return {
    leaseId,
    leaseRef: lease.leaseRef,
    property: {
      id: property.id,
      name: property.name,
      address: `${property.address}, ${property.postalCode} ${property.city}`,
    },
    tenant: {
      id: tenant.id,
      name: `${tenant.firstName} ${tenant.lastName}`,
    },
    year,
    provisionTotal,
    actualCharges,
    actualTotal,
    difference,
    tenantOwes: difference > 0 ? difference : 0,
    landlordOwes: difference < 0 ? Math.abs(difference) : 0,
  }
}

/**
 * List all regularisable leases for a given year (active leases with charges provision > 0).
 */
export async function listRegularisableLeases(year: number): Promise<
  Array<{
    leaseId: string
    leaseRef: string | null
    propertyName: string
    tenantName: string
    chargesProvision: number
    hasCharges: boolean
  }>
> {
  const db = getDb()

  const activeLeases = await db.select().from(leases).where(eq(leases.status, 'active'))

  const results = []
  for (const lease of activeLeases) {
    if (lease.chargesAmount <= 0) continue

    const [property] = await db
      .select({ name: properties.name })
      .from(properties)
      .where(eq(properties.id, lease.propertyId))
      .limit(1)

    const [tenantRow] = await db
      .select({
        firstName: tenants.firstName,
        lastName: tenants.lastName,
      })
      .from(tenants)
      .where(eq(tenants.id, lease.tenantId))
      .limit(1)

    const startDate = new Date(year, 0, 1)
    const endDate = new Date(year, 11, 31, 23, 59, 59)
    const chargesInYear = await db
      .select({ count: sql<number>`count(*)` })
      .from(charges)
      .where(
        and(
          eq(charges.propertyId, lease.propertyId),
          gte(charges.date, startDate),
          lte(charges.date, endDate),
        ),
      )

    results.push({
      leaseId: lease.id,
      leaseRef: lease.leaseRef,
      propertyName: property?.name ?? '—',
      tenantName: tenantRow ? `${tenantRow.firstName} ${tenantRow.lastName}` : '—',
      chargesProvision: lease.chargesAmount,
      hasCharges: (chargesInYear[0]?.count ?? 0) > 0,
    })
  }

  return results
}

/**
 * Generate régularisation PDF letter
 */
export async function generateRegularisationPdf(result: RegularisationResult): Promise<Buffer> {
  const PDFDocument = (await import('pdfkit')).default
  const doc = new PDFDocument({ size: 'A4', margins: { top: 60, bottom: 60, left: 50, right: 50 } })
  const chunks: Buffer[] = []
  doc.on('data', (chunk: Buffer) => chunks.push(chunk))

  const title = `Régularisation des charges — ${result.year}`
  const subtitle = `${result.property.name} — ${result.tenant.name}`

  doc.fontSize(16).font('Helvetica-Bold').text(title, { align: 'center' })
  doc.fontSize(11).font('Helvetica').text(subtitle, { align: 'center' })
  doc.moveDown(0.5)
  doc
    .fontSize(10)
    .text(`Référence bail : ${result.leaseRef ?? result.leaseId}`, { align: 'center' })
  doc.moveDown(1)

  const colX = [50, 200, 350]
  const rowH = 22

  doc.font('Helvetica-Bold').fontSize(10)
  doc.text('Résumé', colX[0])
  doc.moveDown(0.5)

  const summaryData = [
    ['Total provisions versées', `${(result.provisionTotal / 100).toFixed(2)} €`],
    ['Total charges réelles', `${(result.actualTotal / 100).toFixed(2)} €`],
    ['Différence', `${(result.difference / 100).toFixed(2)} €`],
  ]

  doc.font('Helvetica').fontSize(10)
  for (const [label, value] of summaryData) {
    doc.text(label, colX[0])
    doc.text(value, colX[2], doc.y - rowH + 5, { width: 150, align: 'right' })
    doc.moveDown(0.3)
  }

  if (result.tenantOwes > 0) {
    doc.font('Helvetica-Bold').fillColor('#c0392b')
    doc.text(`Le locataire doit : ${(result.tenantOwes / 100).toFixed(2)} €`, colX[0])
    doc.fillColor('#000000')
  } else if (result.landlordOwes > 0) {
    doc.font('Helvetica-Bold').fillColor('#27ae60')
    doc.text(`Le bailleur doit : ${(result.landlordOwes / 100).toFixed(2)} €`, colX[0])
    doc.fillColor('#000000')
  }

  doc.moveDown(1)

  const tableTop = doc.y
  doc.font('Helvetica-Bold').fontSize(9)
  doc.text('Catégorie', colX[0], tableTop)
  doc.text('Description', colX[1], tableTop)
  doc.text('Montant', colX[2], tableTop, { width: 150, align: 'right' })

  doc
    .moveTo(colX[0], tableTop + rowH)
    .lineTo(500, tableTop + rowH)
    .stroke()

  doc.font('Helvetica').fontSize(9)
  let currentY = tableTop + rowH + 5

  const CATEGORY_LABELS: Record<string, string> = {
    electricity: 'Électricité',
    gas: 'Gaz',
    water: 'Eau',
    internet: 'Internet',
    insurance: 'Assurance',
    property_tax: 'Taxe foncière',
    housing_tax: "Taxe d'habitation",
    copropriety_fees: 'Charges copropriété',
    maintenance: 'Entretien',
    repair: 'Réparation',
    management_fees: 'Frais de gestion',
    dpe: 'DPE',
    other: 'Autre',
  }

  for (const charge of result.actualCharges) {
    if (currentY > 700) {
      doc.addPage()
      currentY = 60
    }
    doc.text(CATEGORY_LABELS[charge.category] ?? charge.category, colX[0], currentY)
    doc.text(charge.description, colX[1], currentY, { width: 140 })
    doc.text(`${(charge.amount / 100).toFixed(2)} €`, colX[2], currentY, {
      width: 150,
      align: 'right',
    })
    currentY += rowH
  }

  currentY += 5
  doc.font('Helvetica-Bold').fontSize(9)
  doc.text('Total', colX[0], currentY)
  doc.text(`${(result.actualTotal / 100).toFixed(2)} €`, colX[2], currentY, {
    width: 150,
    align: 'right',
  })

  doc.moveDown(3)
  doc.font('Helvetica').fontSize(9)
  doc.text('Cette régularisation est établie conformément à la loi du 6 juillet 1989.', {
    align: 'center',
  })
  doc.text("En cas de contestation, le locataire dispose d'un délai d'un mois pour répondre.", {
    align: 'center',
  })

  doc.end()

  return new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })
}
