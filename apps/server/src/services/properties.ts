import { getDb } from '@locagest/db'
import { owners, properties, propertyOwners, sciMembers } from '@locagest/db/schema'
import { and, eq } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'

export async function listProperties() {
  const db = getDb()
  const allProperties = await db.select().from(properties).orderBy(properties.name)

  const allOwners = await db.select().from(propertyOwners)
  const ownerMap = new Map<string, typeof allOwners>()
  for (const po of allOwners) {
    const list = ownerMap.get(po.propertyId) ?? []
    list.push(po)
    ownerMap.set(po.propertyId, list)
  }

  const ownerNames = await db
    .select({
      id: owners.id,
      name: owners.name,
      type: owners.type,
    })
    .from(owners)
  const ownerNameMap = new Map(ownerNames.map((o) => [o.id, o]))

  return allProperties.map((p) => ({
    ...p,
    owners: (ownerMap.get(p.id) ?? []).map((po) => ({
      ...po,
      owner: ownerNameMap.get(po.ownerId) ?? {
        id: po.ownerId,
        name: 'Inconnu',
        type: 'individual',
      },
    })),
  }))
}

export async function getProperty(id: string) {
  const db = getDb()
  const [property] = await db.select().from(properties).where(eq(properties.id, id)).limit(1)
  if (!property) return null

  const propOwners = await db
    .select({
      propertyId: propertyOwners.propertyId,
      ownerId: propertyOwners.ownerId,
      ownershipPct: propertyOwners.ownershipPct,
      acquisitionDate: propertyOwners.acquisitionDate,
      purchasePrice: propertyOwners.purchasePrice,
      isPrimary: propertyOwners.isPrimary,
      ownerName: owners.name,
      ownerType: owners.type,
      ownerEmail: owners.email,
      ownerPhone: owners.phone,
      ownerAddress: owners.address,
      ownerSiret: owners.siret,
      ownerCapitalSocial: owners.capitalSocial,
      ownerNotes: owners.notes,
      ownerCreatedAt: owners.createdAt,
      ownerUpdatedAt: owners.updatedAt,
    })
    .from(propertyOwners)
    .innerJoin(owners, eq(propertyOwners.ownerId, owners.id))
    .where(eq(propertyOwners.propertyId, id))

  const sciOwnerIds = propOwners
    .filter((row) => row.ownerType === 'sci' || row.ownerType === 'indivision')
    .map((row) => row.ownerId)

  let membersBySciId: Record<
    string,
    Array<{
      id: string
      sciId: string
      memberName: string
      memberType: string
      partsSociales: number | null
      ownershipPct: number | null
    }>
  > = {}
  if (sciOwnerIds.length > 0) {
    const allMembers = await db.select().from(sciMembers)
    membersBySciId = Object.groupBy(
      allMembers.filter((m) => sciOwnerIds.includes(m.sciId)),
      (m) => m.sciId,
    )
  }

  const ownersWithDetails = propOwners.map((row) => ({
    propertyId: row.propertyId,
    ownerId: row.ownerId,
    ownershipPct: row.ownershipPct,
    acquisitionDate: row.acquisitionDate,
    purchasePrice: row.purchasePrice,
    isPrimary: row.isPrimary,
    owner: {
      id: row.ownerId,
      name: row.ownerName,
      type: row.ownerType,
      email: row.ownerEmail,
      phone: row.ownerPhone,
      address: row.ownerAddress,
      siret: row.ownerSiret,
      capitalSocial: row.ownerCapitalSocial,
      notes: row.ownerNotes,
      createdAt: row.ownerCreatedAt,
      updatedAt: row.ownerUpdatedAt,
    },
    members: membersBySciId[row.ownerId] ?? [],
  }))

  return { ...property, owners: ownersWithDetails }
}

export async function createProperty(input: {
  name: string
  address: string
  addressComplement?: string
  city: string
  postalCode: string
  country?: string
  type?: string
  surfaceM2?: number
  rooms?: number
  bedrooms?: number
  floor?: number
  buildingYear?: number
  dpeClass?: string
  dpeDate?: Date
  gasEmissionClass?: string
  cadastralReference?: string
  lotCopropriete?: string
  managedByThirdParty?: boolean
  thirdPartyManagerId?: string
  notes?: string
  owners?: Array<{ ownerId: string; ownershipPct: number; isPrimary?: boolean }>
}) {
  const db = getDb()
  const id = generateId()
  const now = new Date()

  await db.insert(properties).values({
    id,
    name: input.name,
    address: input.address,
    addressComplement: input.addressComplement ?? null,
    city: input.city,
    postalCode: input.postalCode,
    country: input.country ?? 'FR',
    type: (input.type ?? 'apartment') as
      | 'apartment'
      | 'house'
      | 'garage'
      | 'parking'
      | 'commercial',
    surfaceM2: input.surfaceM2 ?? null,
    rooms: input.rooms ?? null,
    bedrooms: input.bedrooms ?? null,
    floor: input.floor ?? null,
    buildingYear: input.buildingYear ?? null,
    dpeClass: (input.dpeClass as 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G') ?? null,
    dpeDate: input.dpeDate ?? null,
    gasEmissionClass: (input.gasEmissionClass as 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G') ?? null,
    cadastralReference: input.cadastralReference ?? null,
    lotCopropriete: input.lotCopropriete ?? null,
    managedByThirdParty: input.managedByThirdParty ?? false,
    thirdPartyManagerId: input.thirdPartyManagerId ?? null,
    notes: input.notes ?? null,
    createdAt: now,
    updatedAt: now,
  })

  if (input.owners?.length) {
    await db.insert(propertyOwners).values(
      input.owners.map((owner) => ({
        propertyId: id,
        ownerId: owner.ownerId,
        ownershipPct: owner.ownershipPct,
        isPrimary: owner.isPrimary ?? false,
        acquisitionDate: null,
        purchasePrice: null,
      })),
    )
  }

  return getProperty(id)
}

export async function updateProperty(
  id: string,
  input: Record<string, unknown>,
  ownersInput?: Array<{ ownerId: string; ownershipPct: number; isPrimary?: boolean }>,
) {
  const db = getDb()
  const now = new Date()

  const updates: Record<string, unknown> = { updatedAt: now }
  const allowedFields = [
    'name',
    'address',
    'addressComplement',
    'city',
    'postalCode',
    'country',
    'type',
    'surfaceM2',
    'rooms',
    'bedrooms',
    'floor',
    'buildingYear',
    'dpeClass',
    'dpeDate',
    'gasEmissionClass',
    'cadastralReference',
    'lotCopropriete',
    'managedByThirdParty',
    'thirdPartyManagerId',
    'notes',
  ]
  for (const field of allowedFields) {
    if (input[field] !== undefined) {
      updates[field] = input[field] || null
    }
  }

  await db.update(properties).set(updates).where(eq(properties.id, id))

  if (ownersInput) {
    await db.delete(propertyOwners).where(eq(propertyOwners.propertyId, id))
    if (ownersInput.length > 0) {
      await db.insert(propertyOwners).values(
        ownersInput.map((owner) => ({
          propertyId: id,
          ownerId: owner.ownerId,
          ownershipPct: owner.ownershipPct,
          isPrimary: owner.isPrimary ?? false,
          acquisitionDate: null,
          purchasePrice: null,
        })),
      )
    }
  }

  return getProperty(id)
}

export async function deleteProperty(id: string) {
  const db = getDb()
  await db.delete(propertyOwners).where(eq(propertyOwners.propertyId, id))
  await db.delete(properties).where(eq(properties.id, id))
}

export async function addPropertyOwner(
  propertyId: string,
  input: { ownerId: string; ownershipPct: number; isPrimary?: boolean },
) {
  const db = getDb()
  await db.insert(propertyOwners).values({
    propertyId,
    ownerId: input.ownerId,
    ownershipPct: input.ownershipPct,
    isPrimary: input.isPrimary ?? false,
    acquisitionDate: null,
    purchasePrice: null,
  })
  return getProperty(propertyId)
}

export async function removePropertyOwner(propertyId: string, ownerId: string) {
  const db = getDb()
  await db
    .delete(propertyOwners)
    .where(and(eq(propertyOwners.propertyId, propertyId), eq(propertyOwners.ownerId, ownerId)))
}
