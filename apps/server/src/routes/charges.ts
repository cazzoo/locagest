import { zValidator } from '@hono/zod-validator'
import { chargeCreateSchema, chargeUpdateSchema } from '@locagest/shared'
import { Hono } from 'hono'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as chargeService from '../services/charges.ts'

const chargesRoutes = new Hono()

chargesRoutes.get('/', requireAuth, async (c) => {
  const propertyId = c.req.query('propertyId')
  const leaseId = c.req.query('leaseId')
  const category = c.req.query('category')
  const list = await chargeService.listCharges({ propertyId, leaseId, category })
  return c.json({ ok: true, data: list })
})

chargesRoutes.get('/:id', requireAuth, async (c) => {
  const id = c.req.param('id')
  const charge = await chargeService.getCharge(id)
  if (!charge) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Charge introuvable' } }, 404)
  }
  return c.json({ ok: true, data: charge })
})

chargesRoutes.post(
  '/',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', chargeCreateSchema),
  async (c) => {
    const input = c.req.valid('json')
    const charge = await chargeService.createCharge(input)
    return c.json({ ok: true, data: charge }, 201)
  },
)

chargesRoutes.put(
  '/:id',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', chargeUpdateSchema),
  async (c) => {
    const id = c.req.param('id')
    const input = c.req.valid('json')
    const charge = await chargeService.updateCharge(id, input)
    if (!charge) {
      return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Charge introuvable' } }, 404)
    }
    return c.json({ ok: true, data: charge })
  },
)

chargesRoutes.delete('/:id', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const id = c.req.param('id')
  await chargeService.deleteCharge(id)
  return c.json({ ok: true, data: null })
})

export { chargesRoutes }
