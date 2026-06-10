import { z } from 'zod'

export const inventorySchema = z.object({
  id: z.string(),
  leaseId: z.string(),
  type: z.enum(['entry', 'exit', 'intermediate']),
  status: z.enum(['draft', 'in_progress', 'completed', 'signed']),
  date: z.date().nullable(),
  conductedBy: z.string().nullable(),
  propertyCondition: z.enum(['good', 'fair', 'poor']).nullable(),
  generalNotes: z.string().nullable(),
  landlordSignature: z.string().nullable(),
  tenantSignature: z.string().nullable(),
  signedAt: z.date().nullable(),
  pdfPath: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const inventoryRoomSchema = z.object({
  id: z.string(),
  inventoryId: z.string(),
  roomName: z.string(),
  roomType: z.enum([
    'living_room',
    'kitchen',
    'bedroom',
    'bathroom',
    'toilet',
    'entrance',
    'balcony',
    'garage',
    'other',
  ]),
  overallCondition: z.enum(['good', 'fair', 'poor', 'new']).nullable(),
  notes: z.string().nullable(),
  sortOrder: z.number(),
})

export const inventoryItemSchema = z.object({
  id: z.string(),
  roomId: z.string(),
  itemName: z.string(),
  itemType: z.enum([
    'wall',
    'floor',
    'ceiling',
    'window',
    'door',
    'fixture',
    'appliance',
    'furniture',
    'other',
  ]),
  condition: z.enum(['good', 'fair', 'poor', 'new', 'damaged']),
  description: z.string().nullable(),
  photoPaths: z.array(z.string()).nullable(),
  requiresRepair: z.boolean(),
  repairEstimate: z.number().nullable(),
  notes: z.string().nullable(),
  sortOrder: z.number(),
})

export const inventoryCreateSchema = z.object({
  leaseId: z.string().min(1),
  type: z.enum(['entry', 'exit', 'intermediate']),
  date: z.coerce.date().optional(),
  conductedBy: z.string().optional(),
  rooms: z
    .array(
      z.object({
        roomName: z.string().min(1),
        roomType: z.enum([
          'living_room',
          'kitchen',
          'bedroom',
          'bathroom',
          'toilet',
          'entrance',
          'balcony',
          'garage',
          'other',
        ]),
        items: z
          .array(
            z.object({
              itemName: z.string().min(1),
              itemType: z.enum([
                'wall',
                'floor',
                'ceiling',
                'window',
                'door',
                'fixture',
                'appliance',
                'furniture',
                'other',
              ]),
              condition: z.enum(['good', 'fair', 'poor', 'new', 'damaged']).default('good'),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
})
