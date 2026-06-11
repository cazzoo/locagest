import { zValidator } from '@hono/zod-validator'
import { tenantCreateSchema, tenantUpdateSchema } from '@locagest/shared'
import { Hono } from 'hono'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as tenantService from '../services/tenants.ts'

const tenantsRoutes = new Hono()

tenantsRoutes.get('/', requireAuth, async (c) => {
  const list = await tenantService.listTenants()
  return c.json({ ok: true, data: list })
})

tenantsRoutes.get('/:id', requireAuth, async (c) => {
  const id = c.req.param('id')
  const tenant = await tenantService.getTenant(id)
  if (!tenant) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'Locataire introuvable' } },
      404,
    )
  }
  return c.json({ ok: true, data: tenant })
})

tenantsRoutes.post(
  '/',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', tenantCreateSchema),
  async (c) => {
    const input = c.req.valid('json')
    const tenant = await tenantService.createTenant(input)
    return c.json({ ok: true, data: tenant }, 201)
  },
)

tenantsRoutes.put(
  '/:id',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', tenantUpdateSchema),
  async (c) => {
    const id = c.req.param('id')
    const input = c.req.valid('json')
    const tenant = await tenantService.updateTenant(id, input)
    if (!tenant) {
      return c.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'Locataire introuvable' } },
        404,
      )
    }
    return c.json({ ok: true, data: tenant })
  },
)

tenantsRoutes.delete('/:id', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const id = c.req.param('id')
  await tenantService.deleteTenant(id)
  return c.json({ ok: true, data: null })
})

export { tenantsRoutes }
