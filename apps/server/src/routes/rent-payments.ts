import { zValidator } from '@hono/zod-validator'
import { rentPaymentCreateSchema, rentPaymentUpdateSchema } from '@locagest/shared'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as auditService from '../services/audit.ts'
import * as rentService from '../services/rent-payments.ts'

const rentRoutes = new Hono()

rentRoutes.get('/', requireAuth, async (c) => {
  const leaseId = c.req.query('leaseId')
  const periodYear = c.req.query('periodYear') ? Number(c.req.query('periodYear')) : undefined
  const periodMonth = c.req.query('periodMonth') ? Number(c.req.query('periodMonth')) : undefined
  const status = c.req.query('status')
  const list = await rentService.listRentPayments({ leaseId, periodYear, periodMonth, status })
  return c.json({ ok: true, data: list })
})

rentRoutes.get('/summary', requireAuth, async (c) => {
  const propertyId = c.req.query('propertyId')
  const summary = await rentService.getFinancialSummary(propertyId ? { propertyId } : undefined)
  return c.json({ ok: true, data: summary })
})

rentRoutes.get('/:id', requireAuth, async (c) => {
  const id = c.req.param('id')
  const payment = await rentService.getRentPayment(id)
  if (!payment) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Paiement introuvable' } }, 404)
  }
  return c.json({ ok: true, data: payment })
})

rentRoutes.post(
  '/',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', rentPaymentCreateSchema),
  async (c) => {
    const input = c.req.valid('json')
    const payment = await rentService.createRentPayment(input)
    const user = c.get('user') as { id: string; name: string } | null
    await auditService.logAction({
      action: 'create',
      entityType: 'rent_payment',
      entityId: payment.id,
      actorId: user?.id,
      actorName: user?.name,
      details: `Pointage de loyer (${input.periodMonth}/${input.periodYear})`,
    })
    return c.json({ ok: true, data: payment }, 201)
  },
)

rentRoutes.put(
  '/:id',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', rentPaymentUpdateSchema),
  async (c) => {
    const id = c.req.param('id')
    const input = c.req.valid('json')
    const payment = await rentService.updateRentPayment(id, input)
    if (!payment) {
      return c.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'Paiement introuvable' } },
        404,
      )
    }
    const user = c.get('user') as { id: string; name: string } | null
    await auditService.logAction({
      action: 'update',
      entityType: 'rent_payment',
      entityId: id,
      actorId: user?.id,
      actorName: user?.name,
      details: 'Mise à jour de paiement de loyer',
    })
    return c.json({ ok: true, data: payment })
  },
)

rentRoutes.post(
  '/generate-monthly',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({
      year: z.number().int().min(2020).max(2100),
      month: z.number().int().min(1).max(12),
    }),
  ),
  async (c) => {
    const { year, month } = c.req.valid('json')
    const created = await rentService.generateMonthlyPayments(year, month)
    const user = c.get('user') as { id: string; name: string } | null
    await auditService.logAction({
      action: 'generate',
      entityType: 'rent_payment',
      entityId: 'batch',
      actorId: user?.id,
      actorName: user?.name,
      details: `Génération des paiements mensuels ${month}/${year} (${created.length} loyers)`,
    })
    return c.json({ ok: true, data: created }, 201)
  },
)

rentRoutes.post('/detect-late', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const latePayments = await rentService.detectLatePayments()
  return c.json({ ok: true, data: latePayments })
})

rentRoutes.delete('/:id', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const id = c.req.param('id')
  const user = c.get('user') as { id: string; name: string } | null
  await auditService.logAction({
    action: 'delete',
    entityType: 'rent_payment',
    entityId: id,
    actorId: user?.id,
    actorName: user?.name,
    details: 'Suppression de paiement de loyer',
  })
  await rentService.deleteRentPayment(id)
  return c.json({ ok: true, data: null })
})

export { rentRoutes }
