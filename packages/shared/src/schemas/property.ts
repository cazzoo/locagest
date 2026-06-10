import { z } from 'zod'

export const propertySchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  addressComplement: z.string().nullable(),
  city: z.string(),
  postalCode: z.string(),
  country: z.string(),
  type: z.enum(['apartment', 'house', 'garage', 'parking', 'commercial']),
  surfaceM2: z.number().nullable(),
  rooms: z.number().nullable(),
  bedrooms: z.number().nullable(),
  floor: z.number().nullable(),
  buildingYear: z.number().nullable(),
  dpeClass: z.enum(['A', 'B', 'C', 'D', 'E', 'F', 'G']).nullable(),
  dpeDate: z.date().nullable(),
  gasEmissionClass: z.enum(['A', 'B', 'C', 'D', 'E', 'F', 'G']).nullable(),
  cadastralReference: z.string().nullable(),
  lotCopropriete: z.string().nullable(),
  managedByThirdParty: z.boolean(),
  thirdPartyManagerId: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const propertyCreateSchema = z.object({
  name: z.string().min(1, 'Le nom est requis'),
  address: z.string().min(1, "L'adresse est requise"),
  addressComplement: z.string().optional(),
  city: z.string().min(1, 'La ville est requise'),
  postalCode: z
    .string()
    .min(1, 'Le code postal est requis')
    .regex(/^\d{5}$/, 'Code postal invalide'),
  country: z.string().default('FR'),
  type: z.enum(['apartment', 'house', 'garage', 'parking', 'commercial']).default('apartment'),
  surfaceM2: z.number().positive().optional(),
  rooms: z.number().int().min(0).optional(),
  bedrooms: z.number().int().min(0).optional(),
  floor: z.number().int().optional(),
  buildingYear: z.number().int().min(1800).max(2100).optional(),
  dpeClass: z.enum(['A', 'B', 'C', 'D', 'E', 'F', 'G']).optional(),
  dpeDate: z.coerce.date().optional(),
  gasEmissionClass: z.enum(['A', 'B', 'C', 'D', 'E', 'F', 'G']).optional(),
  cadastralReference: z.string().optional(),
  lotCopropriete: z.string().optional(),
  managedByThirdParty: z.boolean().default(false),
  thirdPartyManagerId: z.string().optional(),
  notes: z.string().optional(),
  owners: z
    .array(
      z.object({
        ownerId: z.string(),
        ownershipPct: z.number().int().min(1).max(100),
        isPrimary: z.boolean().default(false),
      }),
    )
    .optional(),
})

export const propertyUpdateSchema = propertyCreateSchema.partial()
