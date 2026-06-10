import { z } from 'zod'

export const ownerSchema = z.object({
  id: z.string(),
  type: z.enum(['individual', 'sci', 'indivision', 'company']),
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  siret: z.string().nullable(),
  capitalSocial: z.number().nullable(),
  notes: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const ownerCreateSchema = z.object({
  type: z.enum(['individual', 'sci', 'indivision', 'company']),
  name: z.string().min(1, 'Le nom est requis'),
  email: z.string().email('Email invalide').optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
  siret: z.string().optional(),
  capitalSocial: z.number().int().min(0).optional(),
  notes: z.string().optional(),
  members: z
    .array(
      z.object({
        memberName: z.string().min(1),
        memberType: z.enum(['associe', 'gerant']),
        partsSociales: z.number().int().min(0).optional(),
        ownershipPct: z.number().int().min(0).max(100).optional(),
      }),
    )
    .optional(),
})

export const ownerUpdateSchema = ownerCreateSchema.partial()
