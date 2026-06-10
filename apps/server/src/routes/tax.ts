import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.ts'
import * as taxService from '../services/tax-assistant.ts'

const taxRoutes = new Hono()

taxRoutes.get(
  '/optimization',
  requireAuth,
  zValidator('query', z.object({ year: z.coerce.number().int().min(2020).max(2099) })),
  async (c) => {
    const { year } = c.req.valid('query')
    const data = await taxService.getTaxOptimization(year)
    return c.json({ ok: true, data })
  },
)

export { taxRoutes }
