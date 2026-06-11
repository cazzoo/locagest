import { getDb } from '@locagest/db'
import {
  leases,
  owners,
  properties,
  propertyOwners,
  rentPayments,
  tenants,
} from '@locagest/db/schema'
import { and, eq } from 'drizzle-orm'

export interface QuittanceData {
  paymentId: string
  periodMonth: number
  periodYear: number
  landlord: {
    name: string
    address: string | null
    email: string | null
    phone: string | null
  }
  tenant: {
    name: string
    address: string | null
    email: string
  }
  property: {
    name: string
    address: string
    city: string
    postalCode: string
  }
  leaseRef: string | null
  rentAmount: number
  chargesAmount: number
  totalAmount: number
  amountPaid: number
  paidDate: Date | null
  paymentMethod: string | null
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  virement: 'Virement bancaire',
  cheque: 'Chèque',
  cb: 'Carte bancaire',
  cash: 'Espèces',
  prelevement: 'Prélèvement automatique',
}

export async function getQuittanceData(paymentId: string): Promise<QuittanceData | null> {
  const db = getDb()

  const [payment] = await db
    .select()
    .from(rentPayments)
    .where(eq(rentPayments.id, paymentId))
    .limit(1)
  if (!payment?.status || payment.status !== 'paid') return null

  const [lease] = await db.select().from(leases).where(eq(leases.id, payment.leaseId)).limit(1)
  if (!lease) return null

  const [property] = await db
    .select()
    .from(properties)
    .where(eq(properties.id, lease.propertyId))
    .limit(1)
  if (!property) return null

  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, lease.tenantId)).limit(1)
  if (!tenant) return null

  const ownerLinks = await db
    .select({ ownerId: propertyOwners.ownerId })
    .from(propertyOwners)
    .where(eq(propertyOwners.propertyId, property.id))
    .limit(1)

  let landlord = {
    name: 'N/A',
    address: null as string | null,
    email: null as string | null,
    phone: null as string | null,
  }
  if (ownerLinks.length > 0) {
    const [owner] = await db
      .select()
      .from(owners)
      .where(eq(owners.id, ownerLinks[0].ownerId))
      .limit(1)
    if (owner) {
      landlord = {
        name: owner.name,
        address: owner.address,
        email: owner.email,
        phone: owner.phone,
      }
    }
  }

  return {
    paymentId: payment.id,
    periodMonth: payment.periodMonth,
    periodYear: payment.periodYear,
    landlord,
    tenant: {
      name: `${tenant.firstName} ${tenant.lastName}`,
      address: tenant.address,
      email: tenant.email,
    },
    property: {
      name: property.name,
      address: property.address,
      city: property.city,
      postalCode: property.postalCode,
    },
    leaseRef: lease.leaseRef,
    rentAmount: payment.rentAmount,
    chargesAmount: payment.chargesAmount,
    totalAmount: payment.totalExpected,
    amountPaid: payment.amountPaid,
    paidDate: payment.paidDate,
    paymentMethod: payment.paymentMethod,
  }
}

export async function getQuittancesForMonth(
  year: number,
  month: number,
): Promise<Array<{ paymentId: string; tenantName: string }>> {
  const db = getDb()
  const payments = await db
    .select({
      id: rentPayments.id,
      leaseId: rentPayments.leaseId,
      tenantFirstName: tenants.firstName,
      tenantLastName: tenants.lastName,
    })
    .from(rentPayments)
    .innerJoin(leases, eq(rentPayments.leaseId, leases.id))
    .innerJoin(tenants, eq(leases.tenantId, tenants.id))
    .where(
      and(
        eq(rentPayments.periodYear, year),
        eq(rentPayments.periodMonth, month),
        eq(rentPayments.status, 'paid'),
      ),
    )

  return payments.map((p) => ({
    paymentId: p.id,
    tenantName: `${p.tenantFirstName} ${p.tenantLastName}`,
  }))
}

export function getPaymentMethodLabel(method: string | null): string {
  if (!method) return 'Non renseigné'
  return PAYMENT_METHOD_LABELS[method] ?? method
}
