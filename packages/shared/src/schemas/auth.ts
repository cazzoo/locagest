import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().email('Email invalide'),
  password: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères'),
})

export const userSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string(),
  role: z.enum(['admin', 'manager', 'viewer']),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const userCreateSchema = z.object({
  email: z.string().email('Email invalide'),
  name: z.string().min(1, 'Le nom est requis'),
  password: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères'),
  role: z.enum(['admin', 'manager', 'viewer']).default('admin'),
})

export const userProfileUpdateSchema = z.object({
  name: z.string().min(1, 'Le nom est requis').optional(),
  email: z.string().email('Email invalide').optional(),
})

export const userPasswordUpdateSchema = z.object({
  currentPassword: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères'),
  newPassword: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères'),
})

export const userOwnerLinksSchema = z.object({
  ownerIds: z.array(z.string().min(1)).min(0),
})
