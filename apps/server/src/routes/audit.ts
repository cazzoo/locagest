import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth.ts'
import * as auditService from '../services/audit.ts'

const auditRoutes = new Hono()

auditRoutes.get('/', requireAuth, async (c) => {
  const action = c.req.query('action')
  const entityType = c.req.query('entity_type')
  const entityId = c.req.query('entity_id')
  const actorId = c.req.query('actor_id')
  const from = c.req.query('from')
  const to = c.req.query('to')
  const limit = c.req.query('limit') ? Number(c.req.query('limit')) : 100

  const entries = await auditService.listAuditLog({
    action,
    entityType,
    entityId,
    actorId,
    from: from ? new Date(from) : undefined,
    to: to ? new Date(to) : undefined,
    limit: Math.min(limit, 500),
  })

  return c.json({ ok: true, data: entries })
})

auditRoutes.get('/recent', requireAuth, async (c) => {
  const limit = c.req.query('limit') ? Number(c.req.query('limit')) : 20
  const entries = await auditService.getRecentActivity(Math.min(limit, 100))
  return c.json({ ok: true, data: entries })
})

export { auditRoutes }
