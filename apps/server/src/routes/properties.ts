import { zValidator } from '@hono/zod-validator'
import { propertyCreateSchema, propertyUpdateSchema } from '@locagest/shared'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as auditService from '../services/audit.ts'
import * as propertyService from '../services/properties.ts'

const propertiesRoutes = new Hono()

propertiesRoutes.get('/', requireAuth, async (c) => {
  const list = await propertyService.listProperties()
  return c.json({ ok: true, data: list })
})

propertiesRoutes.get('/:id', requireAuth, async (c) => {
  const id = c.req.param('id')
  const property = await propertyService.getProperty(id)
  if (!property) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'Propriété introuvable' } },
      404,
    )
  }
  return c.json({ ok: true, data: property })
})

propertiesRoutes.post(
  '/',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', propertyCreateSchema),
  async (c) => {
    const input = c.req.valid('json')
    const property = await propertyService.createProperty(input)
    const user = c.get('user') as { id: string; name: string } | null
    await auditService.logAction({
      action: 'create',
      entityType: 'property',
      entityId: property.id,
      actorId: user?.id,
      actorName: user?.name,
      details: `Création de la propriété "${property.name}"`,
    })
    return c.json({ ok: true, data: property }, 201)
  },
)

propertiesRoutes.put(
  '/:id',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', propertyUpdateSchema),
  async (c) => {
    const id = c.req.param('id')
    const input = c.req.valid('json')
    const owners = input.owners
    const propertyInput = { ...input }
    delete propertyInput.owners
    const property = await propertyService.updateProperty(id, propertyInput, owners)
    if (!property) {
      return c.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'Propriété introuvable' } },
        404,
      )
    }
    const user = c.get('user') as { id: string; name: string } | null
    await auditService.logAction({
      action: 'update',
      entityType: 'property',
      entityId: id,
      actorId: user?.id,
      actorName: user?.name,
      details: `Mise à jour de la propriété "${property.name}"`,
    })
    return c.json({ ok: true, data: property })
  },
)

propertiesRoutes.delete('/:id', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const id = c.req.param('id')
  const user = c.get('user') as { id: string; name: string } | null
  await auditService.logAction({
    action: 'delete',
    entityType: 'property',
    entityId: id,
    actorId: user?.id,
    actorName: user?.name,
    details: 'Suppression de propriété',
  })
  await propertyService.deleteProperty(id)
  return c.json({ ok: true, data: null })
})

const addOwnerSchema = z.object({
  ownerId: z.string().min(1),
  ownershipPct: z.number().int().min(1).max(100),
  isPrimary: z.boolean().default(false),
})

propertiesRoutes.post(
  '/:id/owners',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', addOwnerSchema),
  async (c) => {
    const propertyId = c.req.param('id')
    const input = c.req.valid('json')
    const property = await propertyService.addPropertyOwner(propertyId, input)
    if (!property) {
      return c.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'Propriété introuvable' } },
        404,
      )
    }
    return c.json({ ok: true, data: property }, 201)
  },
)

propertiesRoutes.delete(
  '/:id/owners/:ownerId',
  requireAuth,
  requireRole('admin', 'manager'),
  async (c) => {
    const propertyId = c.req.param('id')
    const ownerId = c.req.param('ownerId')
    await propertyService.removePropertyOwner(propertyId, ownerId)
    return c.json({ ok: true, data: { deleted: true } })
  },
)

export { propertiesRoutes }
