import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.ts'
import * as regService from '../services/regularisation.ts'

export const regularisationRoutes = new Hono()

regularisationRoutes.get('/leases', requireAuth, async (c) => {
  const year = Number(c.req.query('year')) || new Date().getFullYear() - 1
  const leases = await regService.listRegularisableLeases(year)
  return c.json({ ok: true, data: leases })
})

regularisationRoutes.get(
  '/:leaseId',
  requireAuth,
  zValidator(
    'query',
    z.object({
      year: z.coerce.number().int().min(2020).max(2030),
    }),
  ),
  async (c) => {
    const { leaseId } = c.req.param()
    const { year } = c.req.valid('query')
    const result = await regService.computeRegularisation(leaseId, year)
    if (!result) {
      return c.json({ ok: false, error: { code: 'not_found', message: 'Bail non trouvé' } }, 404)
    }
    return c.json({ ok: true, data: result })
  },
)

regularisationRoutes.get(
  '/:leaseId/pdf',
  requireAuth,
  zValidator(
    'query',
    z.object({
      year: z.coerce.number().int().min(2020).max(2030),
    }),
  ),
  async (c) => {
    const { leaseId } = c.req.param()
    const { year } = c.req.valid('query')
    const result = await regService.computeRegularisation(leaseId, year)
    if (!result) {
      return c.json({ ok: false, error: { code: 'not_found', message: 'Bail non trouvé' } }, 404)
    }
    const pdf = await regService.generateRegularisationPdf(result)
    c.header('Content-Type', 'application/pdf')
    c.header(
      'Content-Disposition',
      `attachment; filename="regularisation-${result.leaseRef ?? leaseId}-${year}.pdf"`,
    )
    return c.body(pdf)
  },
)
