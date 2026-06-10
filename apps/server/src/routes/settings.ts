import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import { getAllSettings, getSettingWithMetadata, setSetting } from '../services/settings.ts'

const settingsRoutes = new Hono()

const settingUpdateSchema = z.object({
  value: z.string(),
})

settingsRoutes.get('/', requireAuth, requireRole('admin'), async (c) => {
  const all = await getAllSettings()
  return c.json({ ok: true, data: all })
})

settingsRoutes.get('/:key', requireAuth, requireRole('admin'), async (c) => {
  const key = c.req.param('key')
  const setting = await getSettingWithMetadata(key)
  if (!setting) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'Paramètre introuvable' } },
      404,
    )
  }
  return c.json({ ok: true, data: setting })
})

settingsRoutes.put(
  '/:key',
  requireAuth,
  requireRole('admin'),
  zValidator('json', settingUpdateSchema),
  async (c) => {
    const key = c.req.param('key')
    const { value } = c.req.valid('json')
    await setSetting(key, value)
    return c.json({ ok: true, data: { key, value: isSecretKey(key) ? '••••••••' : value } })
  },
)

settingsRoutes.post('/batch', requireAuth, requireRole('admin'), async (c) => {
  const body = await c.req.json<Record<string, string>>()
  for (const [key, value] of Object.entries(body)) {
    await setSetting(key, value)
  }
  const all = await getAllSettings()
  return c.json({ ok: true, data: all })
})

function isSecretKey(key: string): boolean {
  const prefixes = ['api_key', 'secret', 'password', 'token', 'smtp_pass']
  return prefixes.some((prefix) => key.includes(prefix))
}

export { settingsRoutes }
