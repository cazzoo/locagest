import { z } from 'zod'

export const tenantSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  birthDate: z.date().nullable(),
  nationality: z.string().nullable(),
  address: z.string().nullable(),
  employer: z.string().nullable(),
  annualIncome: z.number().nullable(),
  guarantorName: z.string().nullable(),
  guarantorEmail: z.string().nullable(),
  guarantorPhone: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const tenantCreateSchema = z.object({
  firstName: z.string().min(1, 'Le prénom est requis'),
  lastName: z.string().min(1, 'Le nom est requis'),
  email: z.string().email('Email invalide'),
  phone: z.string().optional(),
  birthDate: z.coerce.date().optional(),
  nationality: z.string().optional(),
  address: z.string().optional(),
  employer: z.string().optional(),
  annualIncome: z.number().int().min(0).optional(),
  guarantorName: z.string().optional(),
  guarantorEmail: z.string().email().optional().or(z.literal('')),
  guarantorPhone: z.string().optional(),
  notes: z.string().optional(),
})

export const tenantUpdateSchema = tenantCreateSchema.partial()
