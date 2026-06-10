import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as legalService from '../services/legal.ts'

type AuthEnv = {
  Variables: {
    user: { id: string; email: string; name: string; role: string } | null
  }
}

const legalRoutes = new Hono<AuthEnv>()

const categoryEnum = z.enum([
  'rent',
  'deposit',
  'eviction',
  'maintenance',
  'insurance',
  'tax',
  'dpe',
  'lease_type',
  'other',
])

const impactEnum = z.enum(['info', 'minor', 'major', 'critical'])
const statusEnum = z.enum(['detected', 'reviewed', 'approved', 'dismissed', 'applied'])

legalRoutes.get('/', requireAuth, async (c) => {
  const status = c.req.query('status') as legalService.LegalStatus | undefined
  const category = c.req.query('category') as legalService.LegalCategory | undefined
  const impactLevel = c.req.query('impact') as legalService.LegalImpact | undefined
  const updates = await legalService.listLegalUpdates({ status, category, impactLevel })
  return c.json({ ok: true, data: updates })
})

legalRoutes.get('/stats', requireAuth, async (c) => {
  const stats = await legalService.getLegalStats()
  return c.json({ ok: true, data: stats })
})

legalRoutes.get('/sources', requireAuth, async (c) => {
  const sources = [
    {
      source: 'service-public.fr',
      label: 'Service-Public.fr — Logement',
      url: 'https://www.service-public.fr/rss/themes/logement/particuliers.xml',
    },
    {
      source: 'legifrance',
      label: 'Legifrance — Textes en vigueur',
      url: 'https://www.legifrance.gouv.fr/rss/liste/LODA',
    },
    {
      source: 'anil',
      label: 'ANIL — Actualités',
      url: 'https://www.anil.org/feed/',
    },
  ]
  return c.json({ ok: true, data: sources })
})

legalRoutes.get('/:id', requireAuth, async (c) => {
  const id = c.req.param('id')
  const update = await legalService.getLegalUpdate(id)
  if (!update) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'Mise à jour introuvable' } },
      404,
    )
  }
  return c.json({ ok: true, data: update })
})

legalRoutes.post(
  '/',
  requireAuth,
  requireRole('admin'),
  zValidator(
    'json',
    z.object({
      title: z.string().min(1).max(500),
      summary: z.string().min(1).max(2000),
      fullContent: z.string().max(10000).optional(),
      sourceUrl: z.string().url().optional().or(z.literal('')),
      category: categoryEnum,
      impactLevel: impactEnum,
      effectiveDate: z.coerce.date().optional(),
      affectedAreas: z.array(z.string()).optional(),
    }),
  ),
  async (c) => {
    const input = c.req.valid('json')
    const update = await legalService.createManualUpdate({
      ...input,
      sourceUrl: input.sourceUrl || undefined,
      effectiveDate: input.effectiveDate,
      affectedAreas: input.affectedAreas,
    })
    return c.json({ ok: true, data: update }, 201)
  },
)

legalRoutes.patch(
  '/:id/status',
  requireAuth,
  zValidator(
    'json',
    z.object({
      status: statusEnum,
    }),
  ),
  async (c) => {
    const user = c.get('user')
    const id = c.req.param('id')
    const { status } = c.req.valid('json')
    const update = await legalService.updateLegalUpdateStatus(id, status, user?.id)
    if (!update) {
      return c.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'Mise à jour introuvable' } },
        404,
      )
    }
    return c.json({ ok: true, data: update })
  },
)

legalRoutes.post(
  '/bulk-status',
  requireAuth,
  requireRole('admin'),
  zValidator(
    'json',
    z.object({
      ids: z.array(z.string()).min(1).max(100),
      status: statusEnum,
    }),
  ),
  async (c) => {
    const user = c.get('user')
    const { ids, status } = c.req.valid('json')
    const count = await legalService.bulkUpdateStatus(ids, status, user?.id)
    return c.json({ ok: true, data: { updated: count } })
  },
)

legalRoutes.delete('/:id', requireAuth, requireRole('admin'), async (c) => {
  const id = c.req.param('id')
  const ok = await legalService.deleteLegalUpdate(id)
  if (!ok) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'Mise à jour introuvable' } },
      404,
    )
  }
  return c.json({ ok: true, data: { deleted: true } })
})

legalRoutes.post('/check', requireAuth, requireRole('admin'), async (c) => {
  const result = await legalService.runLegalMonitoring()
  return c.json({ ok: true, data: result })
})

export { legalRoutes }
