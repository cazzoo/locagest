import { z } from 'zod'

export const CHARGE_CATEGORIES = [
  'electricity',
  'gas',
  'water',
  'internet',
  'insurance',
  'property_tax',
  'housing_tax',
  'copropriety_fees',
  'maintenance',
  'repair',
  'management_fees',
  'dpe',
  'other',
] as const

export const chargeSchema = z.object({
  id: z.string(),
  propertyId: z.string(),
  leaseId: z.string().nullable(),
  category: z.enum(CHARGE_CATEGORIES),
  description: z.string(),
  amount: z.number(),
  date: z.date(),
  isDeductible: z.boolean(),
  isRecurring: z.boolean(),
  recurrencePeriod: z.enum(['monthly', 'quarterly', 'annual']).nullable(),
  documentPath: z.string().nullable(),
  paidBy: z.enum(['owner', 'tenant', 'manager']).nullable(),
  notes: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const chargeCreateSchema = z.object({
  propertyId: z.string().min(1),
  leaseId: z.string().optional(),
  category: z.enum(CHARGE_CATEGORIES),
  description: z.string().min(1, 'La description est requise'),
  amount: z.number().int().min(0, 'Le montant doit être positif'),
  date: z.coerce.date({ required_error: 'La date est requise' }),
  isDeductible: z.boolean().default(false),
  isRecurring: z.boolean().default(false),
  recurrencePeriod: z.enum(['monthly', 'quarterly', 'annual']).optional(),
  paidBy: z.enum(['owner', 'tenant', 'manager']).default('owner'),
  notes: z.string().optional(),
})

export const chargeUpdateSchema = chargeCreateSchema.partial()
