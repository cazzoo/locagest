import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.ts'
import * as calendarService from '../services/calendar.ts'
import * as dashboardService from '../services/dashboard.ts'

const dashboardRoutes = new Hono()

dashboardRoutes.get('/', requireAuth, async (c) => {
  const data = await dashboardService.getDashboard()
  return c.json({ ok: true, data })
})

dashboardRoutes.get('/vacant-properties', requireAuth, async (c) => {
  const data = await dashboardService.getVacantProperties()
  return c.json({ ok: true, data })
})

dashboardRoutes.get(
  '/calendar',
  requireAuth,
  zValidator(
    'query',
    z.object({
      start: z.coerce.string(),
      end: z.coerce.string(),
    }),
  ),
  async (c) => {
    const { start, end } = c.req.valid('query')
    const events = await calendarService.getCalendarEvents(new Date(start), new Date(end))
    return c.json({ ok: true, data: events })
  },
)

export { dashboardRoutes }
