import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.ts'
import * as bilanService from '../services/bilan.ts'
import { generateBilanPdf } from '../services/pdf-generator.ts'

const bilanRoutes = new Hono()

bilanRoutes.get(
  '/',
  requireAuth,
  zValidator(
    'query',
    z.object({
      year: z.coerce.number().int().min(2020).max(2099),
      ownerId: z.string().min(1),
    }),
  ),
  async (c) => {
    const { year, ownerId } = c.req.valid('query')
    const data = await bilanService.getBilanComptable(year, ownerId)
    return c.json({ ok: true, data })
  },
)

bilanRoutes.get(
  '/pdf',
  requireAuth,
  zValidator(
    'query',
    z.object({
      year: z.coerce.number().int().min(2020).max(2099),
      ownerId: z.string().min(1),
    }),
  ),
  async (c) => {
    const { year, ownerId } = c.req.valid('query')
    const bilan = await bilanService.getBilanComptable(year, ownerId)
    const pdfBuffer = await generateBilanPdf(bilan)

    return c.body(pdfBuffer, 200, {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="bilan-comptable-${bilan.owner.name.replace(/\s+/g, '-')}-${year}.pdf"`,
    })
  },
)

bilanRoutes.get('/owners', requireAuth, async (c) => {
  const data = await bilanService.getOwnersWithProperties()
  return c.json({ ok: true, data })
})

export { bilanRoutes }
