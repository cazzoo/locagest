import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.ts'
import * as irl from '../services/irl-revision.ts'

const irlRoutes = new Hono()

irlRoutes.get('/revisions/due', requireAuth, async (c) => {
  const revisions = await irl.getLeasesDueForRevision()
  return c.json({ ok: true, data: revisions })
})

irlRoutes.get('/irl/latest', requireAuth, async (c) => {
  const { getLatestIrl } = await import('@locagest/shared')
  const latest = getLatestIrl()
  return c.json({ ok: true, data: latest })
})

irlRoutes.post('/revisions/:leaseId/apply', requireAuth, async (c) => {
  const leaseId = c.req.param('leaseId')
  const result = await irl.applyRevision(leaseId)
  if (!result) {
    return c.json(
      {
        ok: false,
        error: { code: 'NOT_APPLICABLE', message: 'Révision non applicable pour ce bail' },
      },
      400,
    )
  }
  return c.json({ ok: true, data: result })
})

irlRoutes.post(
  '/compute',
  requireAuth,
  zValidator(
    'json',
    z.object({
      currentRent: z.number().int().positive(),
      oldIrl: z.number().positive(),
      newIrl: z.number().positive(),
    }),
  ),
  async (c) => {
    const { currentRent, oldIrl, newIrl } = c.req.valid('json')
    const result = irl.computeRevision(currentRent, oldIrl, newIrl)
    return c.json({ ok: true, data: result })
  },
)

export { irlRoutes }
