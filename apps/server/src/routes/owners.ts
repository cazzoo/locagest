import { zValidator } from '@hono/zod-validator'
import { ownerCreateSchema, ownerUpdateSchema } from '@locagest/shared'
import { Hono } from 'hono'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as auditService from '../services/audit.ts'
import * as ownerService from '../services/owners.ts'

const ownersRoutes = new Hono()

ownersRoutes.get('/', requireAuth, async (c) => {
  const list = await ownerService.listOwners()
  return c.json({ ok: true, data: list })
})

ownersRoutes.get('/:id', requireAuth, async (c) => {
  const id = c.req.param('id')
  const owner = await ownerService.getOwner(id)
  if (!owner) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'Propriétaire introuvable' } },
      404,
    )
  }
  return c.json({ ok: true, data: owner })
})

ownersRoutes.post(
  '/',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', ownerCreateSchema),
  async (c) => {
    const input = c.req.valid('json')
    const owner = await ownerService.createOwner(input)
    const user = c.get('user') as { id: string; name: string } | null
    await auditService.logAction({
      action: 'create',
      entityType: 'owner',
      entityId: owner.id,
      actorId: user?.id,
      actorName: user?.name,
      details: `Création du propriétaire "${owner.name}"`,
    })
    return c.json({ ok: true, data: owner }, 201)
  },
)

ownersRoutes.put(
  '/:id',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', ownerUpdateSchema),
  async (c) => {
    const id = c.req.param('id')
    const input = c.req.valid('json')
    const owner = await ownerService.updateOwner(id, input)
    if (!owner) {
      return c.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'Propriétaire introuvable' } },
        404,
      )
    }
    const user = c.get('user') as { id: string; name: string } | null
    await auditService.logAction({
      action: 'update',
      entityType: 'owner',
      entityId: id,
      actorId: user?.id,
      actorName: user?.name,
      details: `Mise à jour du propriétaire "${owner.name}"`,
    })
    return c.json({ ok: true, data: owner })
  },
)

ownersRoutes.delete('/:id', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const id = c.req.param('id')
  const user = c.get('user') as { id: string; name: string } | null
  await auditService.logAction({
    action: 'delete',
    entityType: 'owner',
    entityId: id,
    actorId: user?.id,
    actorName: user?.name,
    details: 'Suppression de propriétaire',
  })
  await ownerService.deleteOwner(id)
  return c.json({ ok: true, data: null })
})

export { ownersRoutes }
