import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as escalationService from '../services/late-payment-escalation.ts'

const latePaymentRoutes = new Hono()

latePaymentRoutes.get('/', requireAuth, async (c) => {
  const escalations = await escalationService.getActiveEscalations()
  const stats = escalationService.getEscalationStats(escalations)
  return c.json({ ok: true, data: { escalations, stats } })
})

latePaymentRoutes.get('/resolved', requireAuth, async (c) => {
  const resolved = await escalationService.getResolvedEscalations()
  return c.json({ ok: true, data: resolved })
})

latePaymentRoutes.post('/refresh', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const result = await escalationService.refreshEscalations()
  const escalations = await escalationService.getActiveEscalations()
  const stats = escalationService.getEscalationStats(escalations)
  return c.json({ ok: true, data: { ...result, escalations, stats } })
})

latePaymentRoutes.post(
  '/:id/advance',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({ step: z.enum(['reminder', 'formal_notice', 'huissier_referral']) }),
  ),
  async (c) => {
    const { id } = c.req.param()
    const { step } = c.req.valid('json')
    const updated = await escalationService.advanceEscalation(id, step)
    if (!updated)
      return c.json(
        {
          ok: false,
          error: { code: 'not_found', message: 'Escalation not found or already resolved' },
        },
        404,
      )
    return c.json({ ok: true, data: updated })
  },
)

latePaymentRoutes.post('/:id/resolve', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const { id } = c.req.param()
  const updated = await escalationService.resolveEscalation(id)
  if (!updated)
    return c.json({ ok: false, error: { code: 'not_found', message: 'Escalation not found' } }, 404)
  return c.json({ ok: true, data: updated })
})

latePaymentRoutes.get('/thresholds', requireAuth, async (c) => {
  return c.json({
    ok: true,
    data: {
      reminder: escalationService.getStepThreshold('reminder'),
      formal_notice: escalationService.getStepThreshold('formal_notice'),
      huissier_referral: escalationService.getStepThreshold('huissier_referral'),
    },
  })
})

export { latePaymentRoutes }
