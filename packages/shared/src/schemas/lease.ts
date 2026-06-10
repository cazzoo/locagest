import { z } from 'zod'

export const leaseSchema = z.object({
  id: z.string(),
  leaseRef: z.string().nullable(),
  propertyId: z.string(),
  tenantId: z.string(),
  type: z.enum(['residential', 'commercial', 'seasonal', 'mobility']),
  status: z.enum(['draft', 'active', 'terminated', 'renewed']),
  startDate: z.date(),
  endDate: z.date().nullable(),
  rentAmount: z.number(),
  chargesAmount: z.number(),
  depositAmount: z.number().nullable(),
  depositStatus: z.enum(['pending', 'collected', 'returned', 'partially_returned']),
  depositReturnDate: z.date().nullable(),
  paymentDay: z.number(),
  indexationType: z.enum(['irl', 'none']).nullable(),
  lastIndexationDate: z.date().nullable(),
  lastIndexationRate: z.number().nullable(),
  terminationDate: z.date().nullable(),
  terminationReason: z.string().nullable(),
  managedByThirdParty: z.boolean(),
  thirdPartyManagerName: z.string().nullable(),
  thirdPartyManagerFeesPct: z.number().nullable(),
  notes: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const leaseCreateSchema = z.object({
  propertyId: z.string().min(1, 'La propriété est requise'),
  tenantId: z.string().min(1, 'Le locataire est requis'),
  type: z.enum(['residential', 'commercial', 'seasonal', 'mobility']).default('residential'),
  startDate: z.coerce.date({ required_error: 'La date de début est requise' }),
  endDate: z.coerce.date().optional().nullable(),
  rentAmount: z.number().int().min(0, 'Le loyer doit être positif'),
  chargesAmount: z.number().int().min(0).default(0),
  depositAmount: z.number().int().min(0).optional(),
  paymentDay: z.number().int().min(1).max(31).default(1),
  indexationType: z.enum(['irl', 'none']).optional(),
  managedByThirdParty: z.boolean().default(false),
  thirdPartyManagerName: z.string().optional(),
  thirdPartyManagerFeesPct: z.number().min(0).max(100).optional(),
  notes: z.string().optional(),
})

export const leaseUpdateSchema = leaseCreateSchema.partial().extend({
  status: z.enum(['draft', 'active', 'terminated', 'renewed']).optional(),
  depositStatus: z.enum(['pending', 'collected', 'returned', 'partially_returned']).optional(),
  depositReturnDate: z.coerce.date().optional().nullable(),
  terminationDate: z.coerce.date().optional().nullable(),
  terminationReason: z.string().optional(),
})
