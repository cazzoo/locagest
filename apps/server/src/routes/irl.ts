import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as fetcher from '../services/irl-fetcher.ts'
import * as irl from '../services/irl-revision.ts'
import {
  generateIndexationNoticePdf,
  type IndexationNoticeData,
} from '../services/pdf-generator.ts'

const irlRoutes = new Hono()

irlRoutes.get('/history', requireAuth, async (c) => {
  const history = await fetcher.getIrlHistory()
  return c.json({ ok: true, data: history })
})

irlRoutes.get('/latest', requireAuth, async (c) => {
  const latest = await fetcher.getLatestIrlValue()
  return c.json({ ok: true, data: latest })
})

irlRoutes.post('/fetch', requireAuth, requireRole('admin', 'manager'), async (c) => {
  try {
    const entries = await fetcher.fetchIrlFromInsee()
    const upserted = await fetcher.syncIrlToDb(entries)
    return c.json({
      ok: true,
      data: { fetched: entries.length, new: upserted, entries },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue'
    return c.json({ ok: false, error: { code: 'FETCH_FAILED', message } }, 502)
  }
})

irlRoutes.post('/seed', requireAuth, requireRole('admin'), async (c) => {
  const count = await fetcher.seedIrlFromConstants()
  return c.json({ ok: true, data: { seeded: count } })
})

irlRoutes.get('/revisions/due', requireAuth, async (c) => {
  const revisions = await irl.getLeasesDueForRevision()
  return c.json({ ok: true, data: revisions })
})

irlRoutes.post(
  '/revisions/:leaseId/apply',
  requireAuth,
  requireRole('admin', 'manager'),
  async (c) => {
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
  },
)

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

irlRoutes.post('/notice/:leaseId', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const leaseId = c.req.param('leaseId')
  const noticeData = await irl.buildIndexationNotice(leaseId)
  if (!noticeData) {
    return c.json(
      { ok: false, error: { code: 'NOT_APPLICABLE', message: 'Avis non applicable' } },
      400,
    )
  }
  const fileName = await generateIndexationNoticePdf(noticeData)
  return c.json({ ok: true, data: { fileName } })
})

export { irlRoutes }
