import { getDb } from '@locagest/db'
import { leases, properties } from '@locagest/db/schema'
import { eq } from 'drizzle-orm'

export type PropertyType = 'apartment' | 'house' | 'garage' | 'parking' | 'commercial'
export type RoomCount = 'T1' | 'T2' | 'T3' | 'T4+'

interface ZoneReference {
  city: string
  postalCodes: string[]
  byType: Record<
    PropertyType,
    Record<RoomCount, { reference: number; majoré: number; minoré: number }>
  >
}

export const ZONES: ZoneReference[] = [
  {
    city: 'Paris',
    postalCodes: [
      '75001',
      '75002',
      '75003',
      '75004',
      '75005',
      '75006',
      '75007',
      '75008',
      '75009',
      '75010',
      '75011',
      '75012',
      '75013',
      '75014',
      '75015',
      '75016',
      '75017',
      '75018',
      '75019',
      '75020',
    ],
    byType: {
      apartment: {
        T1: { reference: 28.1, majoré: 33.72, minoré: 22.48 },
        T2: { reference: 26.99, majoré: 32.39, minoré: 21.59 },
        T3: { reference: 25.15, majoré: 30.18, minoré: 20.12 },
        'T4+': { reference: 23.99, majoré: 28.79, minoré: 19.19 },
      },
      house: {
        T1: { reference: 28.1, majoré: 33.72, minoré: 22.48 },
        T2: { reference: 26.99, majoré: 32.39, minoré: 21.59 },
        T3: { reference: 25.15, majoré: 30.18, minoré: 20.12 },
        'T4+': { reference: 23.99, majoré: 28.79, minoré: 19.19 },
      },
      garage: {
        T1: { reference: 10.0, majoré: 12.0, minoré: 8.0 },
        T2: { reference: 10.0, majoré: 12.0, minoré: 8.0 },
        T3: { reference: 10.0, majoré: 12.0, minoré: 8.0 },
        'T4+': { reference: 10.0, majoré: 12.0, minoré: 8.0 },
      },
      parking: {
        T1: { reference: 10.0, majoré: 12.0, minoré: 8.0 },
        T2: { reference: 10.0, majoré: 12.0, minoré: 8.0 },
        T3: { reference: 10.0, majoré: 12.0, minoré: 8.0 },
        'T4+': { reference: 10.0, majoré: 12.0, minoré: 8.0 },
      },
      commercial: {
        T1: { reference: 35.0, majoré: 42.0, minoré: 28.0 },
        T2: { reference: 35.0, majoré: 42.0, minoré: 28.0 },
        T3: { reference: 35.0, majoré: 42.0, minoré: 28.0 },
        'T4+': { reference: 35.0, majoré: 42.0, minoré: 28.0 },
      },
    },
  },
  {
    city: 'Lyon',
    postalCodes: ['69001', '69002', '69003', '69004', '69005', '69006', '69007', '69008', '69009'],
    byType: {
      apartment: {
        T1: { reference: 20.6, majoré: 24.72, minoré: 16.48 },
        T2: { reference: 19.5, majoré: 23.4, minoré: 15.6 },
        T3: { reference: 18.2, majoré: 21.84, minoré: 14.56 },
        'T4+': { reference: 17.1, majoré: 20.52, minoré: 13.68 },
      },
      house: {
        T1: { reference: 20.6, majoré: 24.72, minoré: 16.48 },
        T2: { reference: 19.5, majoré: 23.4, minoré: 15.6 },
        T3: { reference: 18.2, majoré: 21.84, minoré: 14.56 },
        'T4+': { reference: 17.1, majoré: 20.52, minoré: 13.68 },
      },
      garage: {
        T1: { reference: 8.0, majoré: 9.6, minoré: 6.4 },
        T2: { reference: 8.0, majoré: 9.6, minoré: 6.4 },
        T3: { reference: 8.0, majoré: 9.6, minoré: 6.4 },
        'T4+': { reference: 8.0, majoré: 9.6, minoré: 6.4 },
      },
      parking: {
        T1: { reference: 8.0, majoré: 9.6, minoré: 6.4 },
        T2: { reference: 8.0, majoré: 9.6, minoré: 6.4 },
        T3: { reference: 8.0, majoré: 9.6, minoré: 6.4 },
        'T4+': { reference: 8.0, majoré: 9.6, minoré: 6.4 },
      },
      commercial: {
        T1: { reference: 25.0, majoré: 30.0, minoré: 20.0 },
        T2: { reference: 25.0, majoré: 30.0, minoré: 20.0 },
        T3: { reference: 25.0, majoré: 30.0, minoré: 20.0 },
        'T4+': { reference: 25.0, majoré: 30.0, minoré: 20.0 },
      },
    },
  },
  {
    city: 'Lille',
    postalCodes: ['59000', '59160', '59260', '59377', '59491', '59650', '59777', '59800'],
    byType: {
      apartment: {
        T1: { reference: 16.5, majoré: 19.8, minoré: 13.2 },
        T2: { reference: 15.5, majoré: 18.6, minoré: 12.4 },
        T3: { reference: 14.5, majoré: 17.4, minoré: 11.6 },
        'T4+': { reference: 13.5, majoré: 16.2, minoré: 10.8 },
      },
      house: {
        T1: { reference: 16.5, majoré: 19.8, minoré: 13.2 },
        T2: { reference: 15.5, majoré: 18.6, minoré: 12.4 },
        T3: { reference: 14.5, majoré: 17.4, minoré: 11.6 },
        'T4+': { reference: 13.5, majoré: 16.2, minoré: 10.8 },
      },
      garage: {
        T1: { reference: 6.5, majoré: 7.8, minoré: 5.2 },
        T2: { reference: 6.5, majoré: 7.8, minoré: 5.2 },
        T3: { reference: 6.5, majoré: 7.8, minoré: 5.2 },
        'T4+': { reference: 6.5, majoré: 7.8, minoré: 5.2 },
      },
      parking: {
        T1: { reference: 6.5, majoré: 7.8, minoré: 5.2 },
        T2: { reference: 6.5, majoré: 7.8, minoré: 5.2 },
        T3: { reference: 6.5, majoré: 7.8, minoré: 5.2 },
        'T4+': { reference: 6.5, majoré: 7.8, minoré: 5.2 },
      },
      commercial: {
        T1: { reference: 22.0, majoré: 26.4, minoré: 17.6 },
        T2: { reference: 22.0, majoré: 26.4, minoré: 17.6 },
        T3: { reference: 22.0, majoré: 26.4, minoré: 17.6 },
        'T4+': { reference: 22.0, majoré: 26.4, minoré: 17.6 },
      },
    },
  },
  {
    city: 'Bordeaux',
    postalCodes: [
      '33000',
      '33063',
      '33100',
      '33200',
      '33300',
      '33400',
      '33500',
      '33600',
      '33700',
      '33800',
    ],
    byType: {
      apartment: {
        T1: { reference: 17.5, majoré: 21.0, minoré: 14.0 },
        T2: { reference: 16.5, majoré: 19.8, minoré: 13.2 },
        T3: { reference: 15.5, majoré: 18.6, minoré: 12.4 },
        'T4+': { reference: 14.5, majoré: 17.4, minoré: 11.6 },
      },
      house: {
        T1: { reference: 17.5, majoré: 21.0, minoré: 14.0 },
        T2: { reference: 16.5, majoré: 19.8, minoré: 13.2 },
        T3: { reference: 15.5, majoré: 18.6, minoré: 12.4 },
        'T4+': { reference: 14.5, majoré: 17.4, minoré: 11.6 },
      },
      garage: {
        T1: { reference: 7.0, majoré: 8.4, minoré: 5.6 },
        T2: { reference: 7.0, majoré: 8.4, minoré: 5.6 },
        T3: { reference: 7.0, majoré: 8.4, minoré: 5.6 },
        'T4+': { reference: 7.0, majoré: 8.4, minoré: 5.6 },
      },
      parking: {
        T1: { reference: 7.0, majoré: 8.4, minoré: 5.6 },
        T2: { reference: 7.0, majoré: 8.4, minoré: 5.6 },
        T3: { reference: 7.0, majoré: 8.4, minoré: 5.6 },
        'T4+': { reference: 7.0, majoré: 8.4, minoré: 5.6 },
      },
      commercial: {
        T1: { reference: 24.0, majoré: 28.8, minoré: 19.2 },
        T2: { reference: 24.0, majoré: 28.8, minoré: 19.2 },
        T3: { reference: 24.0, majoré: 28.8, minoré: 19.2 },
        'T4+': { reference: 24.0, majoré: 28.8, minoré: 19.2 },
      },
    },
  },
  {
    city: 'Montpellier',
    postalCodes: ['34000', '34070', '34080', '34090'],
    byType: {
      apartment: {
        T1: { reference: 16.0, majoré: 19.2, minoré: 12.8 },
        T2: { reference: 15.0, majoré: 18.0, minoré: 12.0 },
        T3: { reference: 14.0, majoré: 16.8, minoré: 11.2 },
        'T4+': { reference: 13.0, majoré: 15.6, minoré: 10.4 },
      },
      house: {
        T1: { reference: 16.0, majoré: 19.2, minoré: 12.8 },
        T2: { reference: 15.0, majoré: 18.0, minoré: 12.0 },
        T3: { reference: 14.0, majoré: 16.8, minoré: 11.2 },
        'T4+': { reference: 13.0, majoré: 15.6, minoré: 10.4 },
      },
      garage: {
        T1: { reference: 6.0, majoré: 7.2, minoré: 4.8 },
        T2: { reference: 6.0, majoré: 7.2, minoré: 4.8 },
        T3: { reference: 6.0, majoré: 7.2, minoré: 4.8 },
        'T4+': { reference: 6.0, majoré: 7.2, minoré: 4.8 },
      },
      parking: {
        T1: { reference: 6.0, majoré: 7.2, minoré: 4.8 },
        T2: { reference: 6.0, majoré: 7.2, minoré: 4.8 },
        T3: { reference: 6.0, majoré: 7.2, minoré: 4.8 },
        'T4+': { reference: 6.0, majoré: 7.2, minoré: 4.8 },
      },
      commercial: {
        T1: { reference: 20.0, majoré: 24.0, minoré: 16.0 },
        T2: { reference: 20.0, majoré: 24.0, minoré: 16.0 },
        T3: { reference: 20.0, majoré: 24.0, minoré: 16.0 },
        'T4+': { reference: 20.0, majoré: 24.0, minoré: 16.0 },
      },
    },
  },
  {
    city: 'Grenoble',
    postalCodes: ['38000', '38100'],
    byType: {
      apartment: {
        T1: { reference: 15.0, majoré: 18.0, minoré: 12.0 },
        T2: { reference: 14.0, majoré: 16.8, minoré: 11.2 },
        T3: { reference: 13.0, majoré: 15.6, minoré: 10.4 },
        'T4+': { reference: 12.0, majoré: 14.4, minoré: 9.6 },
      },
      house: {
        T1: { reference: 15.0, majoré: 18.0, minoré: 12.0 },
        T2: { reference: 14.0, majoré: 16.8, minoré: 11.2 },
        T3: { reference: 13.0, majoré: 15.6, minoré: 10.4 },
        'T4+': { reference: 12.0, majoré: 14.4, minoré: 9.6 },
      },
      garage: {
        T1: { reference: 5.5, majoré: 6.6, minoré: 4.4 },
        T2: { reference: 5.5, majoré: 6.6, minoré: 4.4 },
        T3: { reference: 5.5, majoré: 6.6, minoré: 4.4 },
        'T4+': { reference: 5.5, majoré: 6.6, minoré: 4.4 },
      },
      parking: {
        T1: { reference: 5.5, majoré: 6.6, minoré: 4.4 },
        T2: { reference: 5.5, majoré: 6.6, minoré: 4.4 },
        T3: { reference: 5.5, majoré: 6.6, minoré: 4.4 },
        'T4+': { reference: 5.5, majoré: 6.6, minoré: 4.4 },
      },
      commercial: {
        T1: { reference: 18.0, majoré: 21.6, minoré: 14.4 },
        T2: { reference: 18.0, majoré: 21.6, minoré: 14.4 },
        T3: { reference: 18.0, majoré: 21.6, minoré: 14.4 },
        'T4+': { reference: 18.0, majoré: 21.6, minoré: 14.4 },
      },
    },
  },
]

export function findZone(postalCode: string): ZoneReference | null {
  return ZONES.find((z) => z.postalCodes.includes(postalCode)) ?? null
}

function roomsToCount(rooms: number | null | undefined): RoomCount {
  if (!rooms) return 'T2'
  if (rooms <= 1) return 'T1'
  if (rooms === 2) return 'T2'
  if (rooms === 3) return 'T3'
  return 'T4+'
}

export type ComplianceStatus = 'compliant' | 'at_limit' | 'over_limit' | 'not_applicable'

export interface RentControlCheck {
  applicable: boolean
  city: string | null
  status: ComplianceStatus
  reference: number
  majoré: number
  minoré: number
  rentPerM2: number
  surfaceM2: number | null
  message: string
}

export function checkRentCompliance(
  postalCode: string,
  propertyType: PropertyType,
  rooms: number | null,
  surfaceM2: number | null,
  rentAmountCents: number,
): RentControlCheck {
  const zone = findZone(postalCode)
  if (!zone) {
    return {
      applicable: false,
      city: null,
      status: 'not_applicable',
      reference: 0,
      majoré: 0,
      minoré: 0,
      rentPerM2: 0,
      surfaceM2,
      message: 'Encadrement des loyers non applicable (hors zone tendue).',
    }
  }

  if (!surfaceM2 || surfaceM2 <= 0) {
    return {
      applicable: true,
      city: zone.city,
      status: 'not_applicable',
      reference: 0,
      majoré: 0,
      minoré: 0,
      rentPerM2: 0,
      surfaceM2,
      message: `Zone tendue (${zone.city}) — renseignez la surface pour vérifier l'encadrement.`,
    }
  }

  const roomCount = roomsToCount(rooms)
  const refs = zone.byType[propertyType]?.[roomCount] ?? zone.byType.apartment[roomCount]
  const rentEuros = rentAmountCents / 100
  const rentPerM2 = rentEuros / surfaceM2

  let status: ComplianceStatus
  let message: string

  if (rentPerM2 > refs.majoré) {
    status = 'over_limit'
    message = `Loyer ${rentPerM2.toFixed(2)} €/m² — au-dessus du loyer majoré (${refs.majoré.toFixed(2)} €/m²). Risque légal : le locataire peut demander une baisse.`
  } else if (rentPerM2 > refs.reference) {
    status = 'at_limit'
    message = `Loyer ${rentPerM2.toFixed(2)} €/m² — entre le loyer de référence (${refs.reference.toFixed(2)} €/m²) et le loyer majoré (${refs.majoré.toFixed(2)} €/m²). Conforme mais proche de la limite.`
  } else {
    status = 'compliant'
    message = `Loyer ${rentPerM2.toFixed(2)} €/m² — sous le loyer de référence (${refs.reference.toFixed(2)} €/m²). Conforme.`
  }

  return {
    applicable: true,
    city: zone.city,
    status,
    reference: refs.reference,
    majoré: refs.majoré,
    minoré: refs.minoré,
    rentPerM2,
    surfaceM2,
    message,
  }
}

export async function checkLeaseCompliance(leaseId: string): Promise<RentControlCheck | null> {
  const db = getDb()
  const [lease] = await db.select().from(leases).where(eq(leases.id, leaseId)).limit(1)
  if (!lease) return null

  const [property] = await db
    .select()
    .from(properties)
    .where(eq(properties.id, lease.propertyId))
    .limit(1)
  if (!property) return null

  return checkRentCompliance(
    property.postalCode,
    property.type as PropertyType,
    property.rooms,
    property.surfaceM2,
    lease.rentAmount,
  )
}
