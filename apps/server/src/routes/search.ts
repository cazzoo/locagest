import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth.ts'
import * as searchService from '../services/search.ts'

const searchRoutes = new Hono()

searchRoutes.get('/', requireAuth, async (c) => {
  const q = c.req.query('q') ?? ''
  const results = await searchService.globalSearch(q)
  return c.json({ ok: true, data: results })
})

export { searchRoutes }
