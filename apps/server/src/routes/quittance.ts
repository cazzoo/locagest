import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.ts'
import { generateQuittancePdf } from '../services/pdf-generator.ts'
import * as quittanceService from '../services/quittance.ts'

const quittanceRoutes = new Hono()

quittanceRoutes.get('/:paymentId', requireAuth, async (c) => {
  const paymentId = c.req.param('paymentId')
  const data = await quittanceService.getQuittanceData(paymentId)
  if (!data) {
    return c.json(
      {
        ok: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Quittance introuvable (paiement non trouvé ou non payé)',
        },
      },
      404,
    )
  }
  return c.json({ ok: true, data })
})

quittanceRoutes.get('/:paymentId/pdf', requireAuth, async (c) => {
  const paymentId = c.req.param('paymentId')
  const data = await quittanceService.getQuittanceData(paymentId)
  if (!data) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'Quittance introuvable' } },
      404,
    )
  }

  const pdfBuffer = await generateQuittancePdf(data)
  const tenantSlug = data.tenant.name.replace(/\s+/g, '-')
  const monthLabel = `${data.periodYear}-${String(data.periodMonth).padStart(2, '0')}`

  return c.body(pdfBuffer, 200, {
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="quittance-${tenantSlug}-${monthLabel}.pdf"`,
  })
})

quittanceRoutes.get(
  '/month/:year/:month',
  requireAuth,
  zValidator(
    'param',
    z.object({
      year: z.coerce.number().int().min(2020).max(2100),
      month: z.coerce.number().int().min(1).max(12),
    }),
  ),
  async (c) => {
    const { year, month } = c.req.valid('param')
    const data = await quittanceService.getQuittancesForMonth(year, month)
    return c.json({ ok: true, data })
  },
)

export { quittanceRoutes }
