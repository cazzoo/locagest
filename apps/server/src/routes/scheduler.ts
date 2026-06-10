import { Hono } from 'hono'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as scheduler from '../services/scheduler.ts'

const schedulerRoutes = new Hono()

schedulerRoutes.get('/status', requireAuth, async (c) => {
  const status = await scheduler.getSchedulerStatus()
  return c.json({ ok: true, data: status })
})

schedulerRoutes.post('/run', requireAuth, requireRole('admin'), async (c) => {
  const [result, renewed] = await Promise.all([
    scheduler.runScheduledChecks(),
    scheduler.runAutoRenewal(),
  ])
  return c.json({ ok: true, data: { ...result, documentsAutoRenewed: renewed } })
})

export { schedulerRoutes }
