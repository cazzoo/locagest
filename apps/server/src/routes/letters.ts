import { zValidator } from '@hono/zod-validator'
import { letterDraftRequestSchema } from '@locagest/shared'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as aiService from '../services/ai.ts'
import * as auditService from '../services/audit.ts'
import * as letterService from '../services/letters.ts'

const letterRoutes = new Hono()

letterRoutes.get(
  '/',
  requireAuth,
  zValidator(
    'query',
    z.object({
      status: z.enum(['draft', 'sent', 'acknowledged', 'cancelled']).optional(),
      letterType: z.string().optional(),
      tenantId: z.string().optional(),
      leaseId: z.string().optional(),
      search: z.string().optional(),
    }),
  ),
  async (c) => {
    const filters = c.req.valid('query')
    const letters = await letterService.listLetters(filters)
    return c.json({ ok: true, data: letters })
  },
)

letterRoutes.get('/stats', requireAuth, async (c) => {
  const stats = await letterService.getLetterStats()
  return c.json({ ok: true, data: stats })
})

letterRoutes.get('/:id', requireAuth, async (c) => {
  const { id } = c.req.param()
  const letter = await letterService.getLetter(id)
  if (!letter)
    return c.json({ ok: false, error: { code: 'not_found', message: 'Lettre introuvable' } }, 404)
  return c.json({ ok: true, data: letter })
})

letterRoutes.post(
  '/',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({
      letterType: z.enum([
        'conge_proprietaire',
        'conge_locataire',
        'relance_loyer',
        'mise_en_demeure',
        'augmentation_loyer',
        'quittance',
        'attestation',
        'reponse_demande',
        'autre',
      ]),
      subject: z.string().min(1),
      content: z.string().min(1),
      tenantId: z.string().optional(),
      leaseId: z.string().optional(),
      propertyId: z.string().optional(),
      ownerId: z.string().optional(),
    }),
  ),
  async (c) => {
    const input = c.req.valid('json')
    const user = c.get('user') as { id: string } | null
    const letter = await letterService.createLetter({ ...input, createdBy: user?.id })
    const actor = c.get('user') as { id: string; name: string } | null
    await auditService.logAction({
      action: 'create',
      entityType: 'letter',
      entityId: letter.id,
      actorId: actor?.id,
      actorName: actor?.name,
      details: `Création de lettre "${input.subject}" (${input.letterType})`,
    })
    return c.json({ ok: true, data: letter }, 201)
  },
)

letterRoutes.post(
  '/generate',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', letterDraftRequestSchema),
  async (c) => {
    const input = c.req.valid('json')
    try {
      const result = await aiService.draftLetter(input)
      const user = c.get('user') as { id: string } | null
      const letter = await letterService.createLetter({
        letterType: input.letterType,
        subject: result.letter.split('\n')[0]?.replace(/^.*?:\s*/, '') ?? 'Nouvelle lettre',
        content: result.letter,
        tenantId: input.tenantId,
        leaseId: input.leaseId,
        propertyId: input.propertyId,
        createdBy: user?.id,
      })
      const actor = c.get('user') as { id: string; name: string } | null
      await auditService.logAction({
        action: 'generate',
        entityType: 'letter',
        entityId: letter.id,
        actorId: actor?.id,
        actorName: actor?.name,
        details: `Génération IA de lettre "${letter.subject}" (${input.letterType})`,
      })
      return c.json({ ok: true, data: letter })
    } catch (err) {
      return c.json(
        { ok: false, error: { code: 'AI_ERROR', message: (err as Error).message } },
        400,
      )
    }
  },
)

letterRoutes.put(
  '/:id',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({
      subject: z.string().min(1).optional(),
      content: z.string().min(1).optional(),
      letterType: z.string().optional(),
      tenantId: z.string().nullable().optional(),
      leaseId: z.string().nullable().optional(),
      propertyId: z.string().nullable().optional(),
      ownerId: z.string().nullable().optional(),
    }),
  ),
  async (c) => {
    const { id } = c.req.param()
    const input = c.req.valid('json')
    const updated = await letterService.updateLetter(id, input)
    if (!updated)
      return c.json(
        {
          ok: false,
          error: { code: 'not_found', message: 'Lettre introuvable ou non modifiable' },
        },
        404,
      )
    const user = c.get('user') as { id: string; name: string } | null
    await auditService.logAction({
      action: 'update',
      entityType: 'letter',
      entityId: id,
      actorId: user?.id,
      actorName: user?.name,
      details: `Modification de lettre "${updated.subject}"`,
    })
    return c.json({ ok: true, data: updated })
  },
)

letterRoutes.post('/:id/send', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const { id } = c.req.param()
  const result = await letterService.sendLetter(id)
  if (!result.ok)
    return c.json(
      { ok: false, error: { code: 'SEND_ERROR', message: result.error ?? 'Erreur' } },
      400,
    )
  const user = c.get('user') as { id: string; name: string } | null
  await auditService.logAction({
    action: 'send',
    entityType: 'letter',
    entityId: id,
    actorId: user?.id,
    actorName: user?.name,
    details: 'Envoi de lettre par email',
  })
  const letter = await letterService.getLetter(id)
  return c.json({ ok: true, data: letter })
})

letterRoutes.post('/:id/acknowledge', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const { id } = c.req.param()
  const updated = await letterService.acknowledgeLetter(id)
  if (!updated)
    return c.json(
      { ok: false, error: { code: 'not_found', message: 'Lettre introuvable ou non envoyée' } },
      404,
    )
  const user = c.get('user') as { id: string; name: string } | null
  await auditService.logAction({
    action: 'acknowledge',
    entityType: 'letter',
    entityId: id,
    actorId: user?.id,
    actorName: user?.name,
    details: 'Accusé de réception de lettre',
  })
  return c.json({ ok: true, data: updated })
})

letterRoutes.delete('/:id', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const { id } = c.req.param()
  const user = c.get('user') as { id: string; name: string } | null
  await auditService.logAction({
    action: 'delete',
    entityType: 'letter',
    entityId: id,
    actorId: user?.id,
    actorName: user?.name,
    details: 'Suppression de lettre',
  })
  const deleted = await letterService.deleteLetter(id)
  if (!deleted)
    return c.json(
      { ok: false, error: { code: 'not_found', message: 'Lettre introuvable ou non supprimable' } },
      404,
    )
  return c.json({ ok: true, data: { deleted: true } })
})

export { letterRoutes }
