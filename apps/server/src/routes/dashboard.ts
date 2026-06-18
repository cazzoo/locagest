import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.ts'
import * as calendarService from '../services/calendar.ts'
import * as complianceService from '../services/compliance.ts'
import * as dashboardService from '../services/dashboard.ts'
import * as energyService from '../services/energy.ts'

const dashboardRoutes = new Hono()

dashboardRoutes.get('/', requireAuth, async (c) => {
  const data = await dashboardService.getDashboard()
  return c.json({ ok: true, data })
})

dashboardRoutes.get('/vacant-properties', requireAuth, async (c) => {
  const data = await dashboardService.getVacantProperties()
  return c.json({ ok: true, data })
})

dashboardRoutes.get('/energy', requireAuth, async (c) => {
  const data = await energyService.getEnergySummary()
  return c.json({ ok: true, data })
})

dashboardRoutes.get('/compliance', requireAuth, async (c) => {
  const months = c.req.query('months') ? Number(c.req.query('months')) : 3
  const data = await complianceService.getComplianceSummary(months)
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
    const startDate = new Date(start)
    const endDate = new Date(end)
    const events = await calendarService.getCalendarEvents(startDate, endDate)
    const complianceDeadlines = await complianceService.getUpcomingComplianceDeadlines(6)
    const complianceEvents = complianceDeadlines
      .filter((d) => {
        const dTime = new Date(d.date).getTime()
        return dTime >= startDate.getTime() && dTime <= endDate.getTime()
      })
      .map((d) => ({
        id: d.id,
        date: d.date,
        type: 'compliance' as const,
        label: `${d.categoryLabel} — ${d.propertyName}`,
        detail: d.status === 'expired' ? 'Expiré' : `Expire dans ${d.daysUntilExpiry}j`,
        entityId: d.propertyId,
        entityType: 'property' as const,
      }))
    return c.json({ ok: true, data: [...events, ...complianceEvents] })
  },
)

export { dashboardRoutes }
