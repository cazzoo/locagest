import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { zValidator } from '@hono/zod-validator'
import { getDb } from '@locagest/db'
import { inventoryAttachments } from '@locagest/db/schema'
import { inventoryCreateSchema } from '@locagest/shared'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as invService from '../services/inventories.ts'
import { generateInventoryPdf } from '../services/pdf-generator.ts'

const inventoryRoutes = new Hono()

// ─── INVENTORY LIST ────────────────────────────────────────────

inventoryRoutes.get('/', requireAuth, async (c) => {
  const leaseId = c.req.query('leaseId')
  const type = c.req.query('type')
  const status = c.req.query('status')
  const list = await invService.listInventories({ leaseId, type, status })
  return c.json({ ok: true, data: list })
})

// ─── ENTRY/EXIT COMPARISON ─────────────────────────────────────

inventoryRoutes.get('/compare/:leaseId', requireAuth, async (c) => {
  const leaseId = c.req.param('leaseId')
  const comparison = await invService.getEntryExitComparison(leaseId)
  if (!comparison) {
    return c.json(
      {
        ok: false,
        error: { code: 'NOT_FOUND', message: 'Aucun état des lieux trouvé pour ce bail' },
      },
      404,
    )
  }
  return c.json({ ok: true, data: comparison })
})

// ─── ROOM TEMPLATES ────────────────────────────────────────────

inventoryRoutes.get('/templates', requireAuth, async (c) => {
  const { ROOM_TEMPLATES } = await import('@locagest/shared')
  return c.json({ ok: true, data: ROOM_TEMPLATES })
})

// ─── SINGLE INVENTORY ──────────────────────────────────────────

inventoryRoutes.get('/:id', requireAuth, async (c) => {
  const id = c.req.param('id')
  const inventory = await invService.getInventoryWithDetails(id)
  if (!inventory) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'État des lieux introuvable' } },
      404,
    )
  }
  return c.json({ ok: true, data: inventory })
})

// ─── CREATE INVENTORY ──────────────────────────────────────────

inventoryRoutes.post(
  '/',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', inventoryCreateSchema),
  async (c) => {
    const input = c.req.valid('json')
    const inventory = await invService.createInventory(input)
    return c.json({ ok: true, data: inventory }, 201)
  },
)

// ─── UPDATE INVENTORY ──────────────────────────────────────────

inventoryRoutes.patch(
  '/:id',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({
      type: z.enum(['entry', 'exit', 'intermediate']).optional(),
      status: z.enum(['draft', 'in_progress', 'completed', 'signed']).optional(),
      date: z.coerce.date().nullable().optional(),
      conductedBy: z.string().nullable().optional(),
      propertyCondition: z.enum(['good', 'fair', 'poor']).nullable().optional(),
      generalNotes: z.string().nullable().optional(),
    }),
  ),
  async (c) => {
    const id = c.req.param('id')
    const input = c.req.valid('json')
    const inventory = await invService.updateInventory(id, input)
    if (!inventory) {
      return c.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'État des lieux introuvable' } },
        404,
      )
    }
    return c.json({ ok: true, data: inventory })
  },
)

// ─── DELETE INVENTORY ──────────────────────────────────────────

inventoryRoutes.delete('/:id', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const id = c.req.param('id')
  await invService.deleteInventory(id)
  return c.json({ ok: true, data: null })
})

// ─── ADD ROOM ──────────────────────────────────────────────────

inventoryRoutes.post(
  '/:id/rooms',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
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
    }),
  ),
  async (c) => {
    const inventoryId = c.req.param('id')
    const input = c.req.valid('json')
    const room = await invService.addRoom(inventoryId, input)
    return c.json({ ok: true, data: room }, 201)
  },
)

// ─── UPDATE ROOM ───────────────────────────────────────────────

inventoryRoutes.patch(
  '/rooms/:roomId',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({
      roomName: z.string().min(1).optional(),
      roomType: z
        .enum([
          'living_room',
          'kitchen',
          'bedroom',
          'bathroom',
          'toilet',
          'entrance',
          'balcony',
          'garage',
          'other',
        ])
        .optional(),
      overallCondition: z.enum(['good', 'fair', 'poor', 'new']).nullable().optional(),
      notes: z.string().nullable().optional(),
      sortOrder: z.number().optional(),
    }),
  ),
  async (c) => {
    const roomId = c.req.param('roomId')
    const input = c.req.valid('json')
    const room = await invService.updateRoom(roomId, input)
    return c.json({ ok: true, data: room })
  },
)

// ─── DELETE ROOM ───────────────────────────────────────────────

inventoryRoutes.delete(
  '/rooms/:roomId',
  requireAuth,
  requireRole('admin', 'manager'),
  async (c) => {
    const roomId = c.req.param('roomId')
    await invService.deleteRoom(roomId)
    return c.json({ ok: true, data: null })
  },
)

// ─── ADD ITEM ──────────────────────────────────────────────────

inventoryRoutes.post(
  '/rooms/:roomId/items',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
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
      description: z.string().optional(),
      requiresRepair: z.boolean().optional(),
      repairEstimate: z.number().optional(),
      notes: z.string().optional(),
    }),
  ),
  async (c) => {
    const roomId = c.req.param('roomId')
    const input = c.req.valid('json')
    const item = await invService.addItem(roomId, input)
    return c.json({ ok: true, data: item }, 201)
  },
)

// ─── UPDATE ITEM ───────────────────────────────────────────────

inventoryRoutes.patch(
  '/items/:itemId',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({
      itemName: z.string().min(1).optional(),
      itemType: z
        .enum([
          'wall',
          'floor',
          'ceiling',
          'window',
          'door',
          'fixture',
          'appliance',
          'furniture',
          'other',
        ])
        .optional(),
      condition: z.enum(['good', 'fair', 'poor', 'new', 'damaged']).optional(),
      description: z.string().nullable().optional(),
      requiresRepair: z.boolean().optional(),
      repairEstimate: z.number().nullable().optional(),
      notes: z.string().nullable().optional(),
      sortOrder: z.number().optional(),
    }),
  ),
  async (c) => {
    const itemId = c.req.param('itemId')
    const input = c.req.valid('json')
    const item = await invService.updateItem(itemId, input)
    return c.json({ ok: true, data: item })
  },
)

// ─── DELETE ITEM ───────────────────────────────────────────────

inventoryRoutes.delete(
  '/items/:itemId',
  requireAuth,
  requireRole('admin', 'manager'),
  async (c) => {
    const itemId = c.req.param('itemId')
    await invService.deleteItem(itemId)
    return c.json({ ok: true, data: null })
  },
)

// ─── UPLOAD ATTACHMENT ─────────────────────────────────────────

inventoryRoutes.post(
  '/:id/attachments',
  requireAuth,
  requireRole('admin', 'manager'),
  async (c) => {
    const inventoryId = c.req.param('id')
    const body = await c.req.parseBody()
    // biome-ignore lint/complexity/useLiteralKeys: parseBody returns Record with dynamic keys
    const file = body['file']

    if (!file || !(file instanceof File)) {
      return c.json({ ok: false, error: { code: 'VALIDATION', message: 'Fichier requis' } }, 400)
    }

    // biome-ignore lint/complexity/useLiteralKeys: parseBody returns Record with dynamic keys
    const roomId = (body['roomId'] as string) || undefined
    // biome-ignore lint/complexity/useLiteralKeys: parseBody returns Record with dynamic keys
    const caption = (body['caption'] as string) || undefined
    // biome-ignore lint/complexity/useLiteralKeys: parseBody returns Record with dynamic keys
    const itemId = (body['itemId'] as string) || undefined

    const attachment = await invService.uploadAttachment(
      inventoryId,
      {
        name: file.name,
        size: file.size,
        type: file.type,
        data: await file.arrayBuffer(),
      },
      { roomId, caption, itemId },
    )

    return c.json({ ok: true, data: attachment }, 201)
  },
)

// ─── LIST ATTACHMENTS ──────────────────────────────────────────

inventoryRoutes.get('/:id/attachments', requireAuth, async (c) => {
  const inventoryId = c.req.param('id')
  const roomId = c.req.query('roomId')
  const attachments = await invService.listAttachments(inventoryId, roomId)
  return c.json({ ok: true, data: attachments })
})

// ─── GET ATTACHMENT FILE ───────────────────────────────────────

inventoryRoutes.get('/attachments/:id/file', requireAuth, async (c) => {
  const id = c.req.param('id')
  const db = getDb()
  const [attachment] = await db
    .select()
    .from(inventoryAttachments)
    .where(eq(inventoryAttachments.id, id))
    .limit(1)

  if (!attachment) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Fichier introuvable' } }, 404)
  }

  const filePath = invService.getAttachmentFilePath(attachment.filePath)
  const buffer = await readFile(filePath)
  return new Response(buffer, {
    headers: {
      'Content-Type': attachment.mimeType,
      'Content-Disposition': `inline; filename="${attachment.fileName}"`,
    },
  })
})

// ─── SIGNATURES ────────────────────────────────────────────────

inventoryRoutes.post(
  '/:id/sign',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({
      landlordSignature: z.string().optional(),
      tenantSignature: z.string().optional(),
    }),
  ),
  async (c) => {
    const id = c.req.param('id')
    const input = c.req.valid('json')
    const inventory = await invService.saveSignatures(id, input)
    if (!inventory) {
      return c.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'État des lieux introuvable' } },
        404,
      )
    }
    return c.json({ ok: true, data: inventory })
  },
)

inventoryRoutes.get('/:id/pdf', requireAuth, async (c) => {
  const id = c.req.param('id')
  const details = await invService.getInventoryWithDetails(id)
  if (!details) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'État des lieux introuvable' } },
      404,
    )
  }

  const fileName = await generateInventoryPdf(details)
  const pdfPath = resolve(process.cwd(), 'data', 'pdfs', fileName)
  const buffer = await readFile(pdfPath)

  return new Response(buffer, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="etat-des-lieux-${id}.pdf"`,
    },
  })
})

export { inventoryRoutes }
