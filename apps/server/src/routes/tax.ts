import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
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

taxRoutes.get(
  '/proposals',
  requireAuth,
  zValidator(
    'query',
    z.object({
      year: z.coerce.number().int().min(2020).max(2099),
      status: z.enum(['active', 'snoozed', 'ignored', 'approved']).optional(),
    }),
  ),
  async (c) => {
    const { year, status } = c.req.valid('query')
    await taxService.generateAndPersistProposals(year)
    const proposals = await taxService.getTaxProposals(year, status)
    return c.json({ ok: true, data: proposals })
  },
)

taxRoutes.post(
  '/proposals/:id/snooze',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', z.object({ untilYear: z.number().int().min(2020).max(2099) })),
  async (c) => {
    const { id } = c.req.param()
    const { untilYear } = c.req.valid('json')
    const proposal = await taxService.snoozeProposal(id, untilYear)
    if (!proposal)
      return c.json({ ok: false, error: { code: 'not_found', message: 'Proposal not found' } }, 404)
    return c.json({ ok: true, data: proposal })
  },
)

taxRoutes.post('/proposals/:id/ignore', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const { id } = c.req.param()
  const userId = c.get('user')?.id
  if (!userId)
    return c.json({ ok: false, error: { code: 'unauthorized', message: 'Unauthorized' } }, 401)
  const proposal = await taxService.ignoreProposal(id, userId)
  if (!proposal)
    return c.json({ ok: false, error: { code: 'not_found', message: 'Proposal not found' } }, 404)
  return c.json({ ok: true, data: proposal })
})

taxRoutes.post(
  '/proposals/:id/restore',
  requireAuth,
  requireRole('admin', 'manager'),
  async (c) => {
    const { id } = c.req.param()
    const proposal = await taxService.restoreProposal(id)
    if (!proposal)
      return c.json({ ok: false, error: { code: 'not_found', message: 'Proposal not found' } }, 404)
    return c.json({ ok: true, data: proposal })
  },
)

export { taxRoutes }
