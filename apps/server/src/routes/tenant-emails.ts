import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as auditService from '../services/audit.ts'
import * as tenantEmailService from '../services/tenant-emails.ts'

const tenantEmailRoutes = new Hono()

tenantEmailRoutes.get('/templates', requireAuth, async (c) => {
  const templates = await tenantEmailService.getTemplates()
  return c.json({ ok: true, data: templates })
})

tenantEmailRoutes.get('/context', requireAuth, async (c) => {
  const tenantId = c.req.query('tenantId')
  const leaseId = c.req.query('leaseId')
  if (!tenantId) {
    return c.json({ ok: false, error: { code: 'VALIDATION', message: 'tenantId requis' } }, 400)
  }
  const vars = await tenantEmailService.getTenantContextForTemplate(tenantId, leaseId ?? undefined)
  return c.json({ ok: true, data: vars })
})

tenantEmailRoutes.get('/stats', requireAuth, async (c) => {
  const tenantId = c.req.query('tenantId')
  if (!tenantId) {
    return c.json({ ok: false, error: { code: 'VALIDATION', message: 'tenantId requis' } }, 400)
  }
  const stats = await tenantEmailService.getEmailStats(tenantId)
  return c.json({ ok: true, data: stats })
})

tenantEmailRoutes.get('/', requireAuth, async (c) => {
  const tenantId = c.req.query('tenantId')
  if (!tenantId) {
    return c.json({ ok: false, error: { code: 'VALIDATION', message: 'tenantId requis' } }, 400)
  }
  const limit = c.req.query('limit') ? Number(c.req.query('limit')) : 50
  const offset = c.req.query('offset') ? Number(c.req.query('offset')) : 0
  const emails = await tenantEmailService.listTenantEmails(tenantId, { limit, offset })
  return c.json({ ok: true, data: emails })
})

tenantEmailRoutes.post(
  '/',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({
      tenantId: z.string().min(1),
      leaseId: z.string().optional(),
      subject: z.string().min(1, 'Le sujet est requis'),
      body: z.string().min(1, 'Le contenu est requis'),
      templateId: z.string().optional(),
    }),
  ),
  async (c) => {
    const input = c.req.valid('json')
    const user = c.get('user') as { id: string; name: string } | null
    const result = await tenantEmailService.sendTenantEmail(input, user?.name)

    if (!result.ok) {
      return c.json({ ok: false, error: { code: 'SEND_ERROR', message: result.error } }, 400)
    }

    await auditService.logAction({
      action: 'send',
      entityType: 'tenant_email',
      entityId: result.email.id,
      actorId: user?.id,
      actorName: user?.name,
      details: `Email envoyé à ${result.email.toEmail} : "${input.subject}"`,
    })

    return c.json({ ok: true, data: result.email }, 201)
  },
)

tenantEmailRoutes.post('/:id/reply', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const id = c.req.param('id')
  const updated = await tenantEmailService.markAsReplied(id)
  if (!updated) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Email introuvable' } }, 404)
  }
  const user = c.get('user') as { id: string; name: string } | null
  await auditService.logAction({
    action: 'reply',
    entityType: 'tenant_email',
    entityId: id,
    actorId: user?.id,
    actorName: user?.name,
    details: `Réponse enregistrée pour : "${updated.subject}"`,
  })
  return c.json({ ok: true, data: updated })
})

tenantEmailRoutes.delete('/:id', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const id = c.req.param('id')
  const deleted = await tenantEmailService.deleteTenantEmail(id)
  if (!deleted) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Email introuvable' } }, 404)
  }
  return c.json({ ok: true, data: null })
})

export { tenantEmailRoutes }
