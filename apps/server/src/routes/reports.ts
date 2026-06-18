import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.ts'
import * as projections from '../services/projections.ts'
import * as reports from '../services/reports.ts'

const reportsRoutes = new Hono()

reportsRoutes.get(
  '/year',
  requireAuth,
  zValidator('query', z.object({ year: z.coerce.number().int().min(2020).max(2099) })),
  async (c) => {
    const { year } = c.req.valid('query')
    const data = await reports.getYearReport(year)
    return c.json({ ok: true, data })
  },
)

reportsRoutes.get(
  '/properties',
  requireAuth,
  zValidator('query', z.object({ year: z.coerce.number().int().min(2020).max(2099) })),
  async (c) => {
    const { year } = c.req.valid('query')
    const data = await reports.getPropertyReports(year)
    return c.json({ ok: true, data })
  },
)

reportsRoutes.get(
  '/owners',
  requireAuth,
  zValidator('query', z.object({ year: z.coerce.number().int().min(2020).max(2099) })),
  async (c) => {
    const { year } = c.req.valid('query')
    const data = await reports.getOwnerReports(year)
    return c.json({ ok: true, data })
  },
)

reportsRoutes.get(
  '/categories',
  requireAuth,
  zValidator('query', z.object({ year: z.coerce.number().int().min(2020).max(2099) })),
  async (c) => {
    const { year } = c.req.valid('query')
    const data = await reports.getCategoryBreakdown(year)
    return c.json({ ok: true, data })
  },
)

reportsRoutes.get(
  '/tax',
  requireAuth,
  zValidator('query', z.object({ year: z.coerce.number().int().min(2020).max(2099) })),
  async (c) => {
    const { year } = c.req.valid('query')
    const data = await reports.getTaxReport(year)
    return c.json({ ok: true, data })
  },
)

reportsRoutes.get(
  '/export-csv',
  requireAuth,
  zValidator('query', z.object({ year: z.coerce.number().int().min(2020).max(2099) })),
  async (c) => {
    const { year } = c.req.valid('query')
    const report = await reports.getTaxReport(year)
    const csv = reports.generateCsv(report)
    return c.body(csv, 200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="locagest-rapport-fiscal-${year}.csv"`,
    })
  },
)

reportsRoutes.get('/projections', requireAuth, async (c) => {
  const irlRate = c.req.query('irlRate') ? Number(c.req.query('irlRate')) : undefined
  const chargeGrowth = c.req.query('chargeGrowth') ? Number(c.req.query('chargeGrowth')) : undefined
  const data = await projections.getPortfolioProjection(irlRate, chargeGrowth)
  return c.json({ ok: true, data })
})

reportsRoutes.get('/years', requireAuth, async (c) => {
  const data = await reports.getAvailableYears()
  const currentYear = new Date().getFullYear()
  if (!data.includes(currentYear)) data.unshift(currentYear)
  return c.json({ ok: true, data })
})

export { reportsRoutes }
