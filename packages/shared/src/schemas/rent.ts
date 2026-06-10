import { z } from 'zod'

export const rentPaymentSchema = z.object({
  id: z.string(),
  leaseId: z.string(),
  periodYear: z.number(),
  periodMonth: z.number(),
  rentAmount: z.number(),
  chargesAmount: z.number(),
  totalExpected: z.number(),
  amountPaid: z.number(),
  paidDate: z.date().nullable(),
  paymentMethod: z.enum(['virement', 'cheque', 'cb', 'cash', 'prelevement']).nullable(),
  status: z.enum(['pending', 'partial', 'paid', 'late', 'cancelled']),
  lateFee: z.number().nullable(),
  notes: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const rentPaymentCreateSchema = z.object({
  leaseId: z.string().min(1),
  periodYear: z.number().int().min(2020).max(2100),
  periodMonth: z.number().int().min(1).max(12),
  rentAmount: z.number().int().min(0),
  chargesAmount: z.number().int().min(0).default(0),
  totalExpected: z.number().int().min(0),
  paymentDay: z.number().int().min(1).max(31).default(1),
})

export const rentPaymentUpdateSchema = z.object({
  amountPaid: z.number().int().min(0).optional(),
  paidDate: z.coerce.date().optional().nullable(),
  paymentMethod: z.enum(['virement', 'cheque', 'cb', 'cash', 'prelevement']).optional(),
  status: z.enum(['pending', 'partial', 'paid', 'late', 'cancelled']).optional(),
  lateFee: z.number().int().min(0).optional(),
  notes: z.string().optional(),
})
