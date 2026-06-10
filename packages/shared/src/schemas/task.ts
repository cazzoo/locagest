import { z } from 'zod'

export const taskSchema = z.object({
  id: z.string(),
  entityType: z.string().nullable(),
  entityId: z.string().nullable(),
  title: z.string(),
  description: z.string().nullable(),
  dueDate: z.date().nullable(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  status: z.enum(['pending', 'in_progress', 'done', 'cancelled']),
  assignedTo: z.string().nullable(),
  category: z.enum(['administrative', 'maintenance', 'legal', 'financial', 'document', 'other']),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const taskCreateSchema = z.object({
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  title: z.string().min(1, 'Le titre est requis'),
  description: z.string().optional(),
  dueDate: z.date().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  category: z.enum(['administrative', 'maintenance', 'legal', 'financial', 'document', 'other']),
})

export const taskUpdateSchema = taskCreateSchema.partial().extend({
  status: z.enum(['pending', 'in_progress', 'done', 'cancelled']).optional(),
})
