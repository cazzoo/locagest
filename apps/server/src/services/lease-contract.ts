import { getDb } from '@locagest/db'
import { leases, owners, properties, propertyOwners, tenants } from '@locagest/db/schema'
import { eq } from 'drizzle-orm'

export interface LeaseContractData {
  leaseRef: string | null
  leaseType: string
  startDate: Date
  endDate: Date | null
  rentAmount: number
  chargesAmount: number
  depositAmount: number | null
  paymentDay: number
  indexationType: string | null
  notes: string | null
  managedByThirdParty: boolean
  thirdPartyManagerName: string | null
  thirdPartyManagerFeesPct: number | null
  landlord: {
    name: string
    address: string | null
    email: string | null
    phone: string | null
    type: string
    siret: string | null
    capitalSocial: number | null
  }
  tenant: {
    firstName: string
    lastName: string
    email: string
    phone: string | null
    address: string | null
    birthDate: Date | null
    nationality: string | null
  }
  property: {
    name: string
    address: string
    addressComplement: string | null
    city: string
    postalCode: string
    type: string
    surfaceM2: number | null
    rooms: number | null
    bedrooms: number | null
    floor: number | null
    dpeClass: string | null
    cadastralReference: string | null
  }
}

const LEASE_TYPE_LABELS: Record<string, string> = {
  residential: "Location nue (bail d'habitation)",
  commercial: 'Bail commercial',
  seasonal: 'Location saisonnière',
  mobility: 'Bail mobilité',
}

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  apartment: 'Appartement',
  house: 'Maison',
  garage: 'Garage',
  parking: 'Parking',
  commercial: 'Local commercial',
}

export function getLeaseTypeLabel(type: string): string {
  return LEASE_TYPE_LABELS[type] ?? type
}

export function getPropertyTypeLabel(type: string): string {
  return PROPERTY_TYPE_LABELS[type] ?? type
}

export async function getLeaseContractData(leaseId: string): Promise<LeaseContractData | null> {
  const db = getDb()

  const [lease] = await db.select().from(leases).where(eq(leases.id, leaseId)).limit(1)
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

  let landlord: LeaseContractData['landlord'] = {
    name: 'N/A',
    address: null,
    email: null,
    phone: null,
    type: 'individual',
    siret: null,
    capitalSocial: null,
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
        type: owner.type,
        siret: owner.siret,
        capitalSocial: owner.capitalSocial,
      }
    }
  }

  return {
    leaseRef: lease.leaseRef,
    leaseType: lease.type,
    startDate: lease.startDate,
    endDate: lease.endDate,
    rentAmount: lease.rentAmount,
    chargesAmount: lease.chargesAmount,
    depositAmount: lease.depositAmount,
    paymentDay: lease.paymentDay,
    indexationType: lease.indexationType,
    notes: lease.notes,
    managedByThirdParty: lease.managedByThirdParty,
    thirdPartyManagerName: lease.thirdPartyManagerName,
    thirdPartyManagerFeesPct: lease.thirdPartyManagerFeesPct,
    landlord,
    tenant: {
      firstName: tenant.firstName,
      lastName: tenant.lastName,
      email: tenant.email,
      phone: tenant.phone,
      address: tenant.address,
      birthDate: tenant.birthDate,
      nationality: tenant.nationality,
    },
    property: {
      name: property.name,
      address: property.address,
      addressComplement: property.addressComplement,
      city: property.city,
      postalCode: property.postalCode,
      type: property.type,
      surfaceM2: property.surfaceM2,
      rooms: property.rooms,
      bedrooms: property.bedrooms,
      floor: property.floor,
      dpeClass: property.dpeClass,
      cadastralReference: property.cadastralReference,
    },
  }
}
