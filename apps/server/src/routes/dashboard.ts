import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth.ts'
import * as dashboardService from '../services/dashboard.ts'

const dashboardRoutes = new Hono()

dashboardRoutes.get('/', requireAuth, async (c) => {
  const data = await dashboardService.getDashboard()
  return c.json({ ok: true, data })
})

export { dashboardRoutes }
