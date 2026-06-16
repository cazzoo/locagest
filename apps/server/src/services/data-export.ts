import { getDb } from '@locagest/db'
import {
  charges,
  leases,
  properties,
  propertyOwners,
  rentPayments,
  tenants,
} from '@locagest/db/schema'
import { desc } from 'drizzle-orm'

function csvEscape(value: unknown): string {
  if (value == null) return ''
  const str = String(value)
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function rowsToCsv(headers: string[], rows: Array<Record<string, unknown>>): string {
  const headerLine = headers.join(',')
  const dataLines = rows.map((row) => headers.map((h) => csvEscape(row[h])).join(','))
  return [headerLine, ...dataLines].join('\n')
}

export async function exportProperties(): Promise<string> {
  const db = getDb()
  const props = await db.select().from(properties).orderBy(properties.name)
  const ownerLinks = await db.select().from(propertyOwners)

  const rows = props.map((p) => {
    const links = ownerLinks.filter((l) => l.propertyId === p.id)
    return {
      name: p.name,
      type: p.type,
      address: p.address,
      addressComplement: p.addressComplement ?? '',
      postalCode: p.postalCode,
      city: p.city,
      country: p.country,
      surfaceM2: p.surfaceM2 ?? '',
      rooms: p.rooms ?? '',
      bedrooms: p.bedrooms ?? '',
      floor: p.floor ?? '',
      buildingYear: p.buildingYear ?? '',
      dpeClass: p.dpeClass ?? '',
      gasEmissionClass: p.gasEmissionClass ?? '',
      cadastralReference: p.cadastralReference ?? '',
      lotCopropriete: p.lotCopropriete ?? '',
      managedByThirdParty: p.managedByThirdParty ? 'oui' : 'non',
      ownerCount: links.length,
    }
  })

  return rowsToCsv(
    [
      'name',
      'type',
      'address',
      'addressComplement',
      'postalCode',
      'city',
      'country',
      'surfaceM2',
      'rooms',
      'bedrooms',
      'floor',
      'buildingYear',
      'dpeClass',
      'gasEmissionClass',
      'cadastralReference',
      'lotCopropriete',
      'managedByThirdParty',
      'ownerCount',
    ],
    rows,
  )
}

export async function exportTenants(): Promise<string> {
  const db = getDb()
  const allTenants = await db.select().from(tenants).orderBy(tenants.lastName)

  const rows = allTenants.map((t) => ({
    firstName: t.firstName,
    lastName: t.lastName,
    email: t.email,
    phone: t.phone ?? '',
    birthDate: t.birthDate ?? '',
    nationality: t.nationality ?? '',
    address: t.address ?? '',
    employer: t.employer ?? '',
    annualIncome: t.annualIncome ? (t.annualIncome / 100).toFixed(2) : '',
    guarantorName: t.guarantorName ?? '',
    guarantorEmail: t.guarantorEmail ?? '',
    guarantorPhone: t.guarantorPhone ?? '',
  }))

  return rowsToCsv(
    [
      'firstName',
      'lastName',
      'email',
      'phone',
      'birthDate',
      'nationality',
      'address',
      'employer',
      'annualIncome',
      'guarantorName',
      'guarantorEmail',
      'guarantorPhone',
    ],
    rows,
  )
}

export async function exportLeases(): Promise<string> {
  const db = getDb()
  const allLeases = await db.select().from(leases).orderBy(desc(leases.startDate))
  const allProperties = await db.select().from(properties)
  const allTenants = await db.select().from(tenants)
  const propMap = new Map(allProperties.map((p) => [p.id, p.name]))
  const tenantMap = new Map(allTenants.map((t) => [t.id, `${t.firstName} ${t.lastName}`]))

  const rows = allLeases.map((l) => ({
    leaseRef: l.leaseRef ?? '',
    property: propMap.get(l.propertyId) ?? '',
    tenant: tenantMap.get(l.tenantId) ?? '',
    type: l.type,
    status: l.status,
    startDate: l.startDate?.toISOString().slice(0, 10) ?? '',
    endDate: l.endDate?.toISOString().slice(0, 10) ?? '',
    rentAmount: l.rentAmount ? (l.rentAmount / 100).toFixed(2) : '',
    chargesAmount: l.chargesAmount ? (l.chargesAmount / 100).toFixed(2) : '',
    depositAmount: l.depositAmount ? (l.depositAmount / 100).toFixed(2) : '',
    depositStatus: l.depositStatus,
    paymentDay: l.paymentDay,
  }))

  return rowsToCsv(
    [
      'leaseRef',
      'property',
      'tenant',
      'type',
      'status',
      'startDate',
      'endDate',
      'rentAmount',
      'chargesAmount',
      'depositAmount',
      'depositStatus',
      'paymentDay',
    ],
    rows,
  )
}

export async function exportRentPayments(): Promise<string> {
  const db = getDb()
  const payments = await db
    .select()
    .from(rentPayments)
    .orderBy(desc(rentPayments.periodYear), desc(rentPayments.periodMonth))
  const allLeases = await db.select().from(leases)
  const leaseMap = new Map(allLeases.map((l) => [l.id, l.leaseRef ?? l.id.slice(0, 8)]))

  const rows = payments.map((p) => ({
    leaseRef: leaseMap.get(p.leaseId) ?? '',
    periodYear: p.periodYear,
    periodMonth: p.periodMonth,
    rentAmount: (p.rentAmount / 100).toFixed(2),
    chargesAmount: (p.chargesAmount / 100).toFixed(2),
    totalExpected: (p.totalExpected / 100).toFixed(2),
    amountPaid: (p.amountPaid / 100).toFixed(2),
    paidDate: p.paidDate?.toISOString().slice(0, 10) ?? '',
    paymentMethod: p.paymentMethod ?? '',
    status: p.status,
    lateFee: p.lateFee ? (p.lateFee / 100).toFixed(2) : '',
  }))

  return rowsToCsv(
    [
      'leaseRef',
      'periodYear',
      'periodMonth',
      'rentAmount',
      'chargesAmount',
      'totalExpected',
      'amountPaid',
      'paidDate',
      'paymentMethod',
      'status',
      'lateFee',
    ],
    rows,
  )
}

export async function exportCharges(): Promise<string> {
  const db = getDb()
  const allCharges = await db.select().from(charges).orderBy(desc(charges.date))
  const allProperties = await db.select().from(properties)
  const propMap = new Map(allProperties.map((p) => [p.id, p.name]))

  const rows = allCharges.map((c) => ({
    property: c.propertyId ? (propMap.get(c.propertyId) ?? '') : '',
    category: c.category,
    description: c.description ?? '',
    amount: (c.amount / 100).toFixed(2),
    date: c.date?.toISOString().slice(0, 10) ?? '',
    paidBy: c.paidBy,
    deductible: c.deductible ? 'oui' : 'non',
    recurring: c.recurring ?? '',
  }))

  return rowsToCsv(
    ['property', 'category', 'description', 'amount', 'date', 'paidBy', 'deductible', 'recurring'],
    rows,
  )
}

export async function exportAll(): Promise<string> {
  const [props, tens, leas, rent, chrg] = await Promise.all([
    exportProperties(),
    exportTenants(),
    exportLeases(),
    exportRentPayments(),
    exportCharges(),
  ])

  return [
    '=== PROPRIETES ===',
    props,
    '',
    '=== LOCATAIRES ===',
    tens,
    '',
    '=== BAUX ===',
    leas,
    '',
    '=== PAIEMENTS LOYERS ===',
    rent,
    '',
    '=== CHARGES ===',
    chrg,
  ].join('\n')
}
