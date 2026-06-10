import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as notifService from '../services/notifications.ts'

const notificationRoutes = new Hono()

// ─── CONFIG ────────────────────────────────────────────────────

notificationRoutes.get('/config', requireAuth, requireRole('admin'), async (c) => {
  const configs = await notifService.listConfigs()
  return c.json({ ok: true, data: configs })
})

notificationRoutes.post(
  '/config',
  requireAuth,
  requireRole('admin'),
  zValidator(
    'json',
    z.object({
      channel: z.enum(['email', 'ntfy', 'gotify', 'webhook']),
      enabled: z.boolean().default(false),
      config: z.record(z.unknown()),
    }),
  ),
  async (c) => {
    const input = c.req.valid('json')
    const config = await notifService.createConfig(input)
    return c.json({ ok: true, data: config }, 201)
  },
)

notificationRoutes.patch(
  '/config/:id',
  requireAuth,
  requireRole('admin'),
  zValidator(
    'json',
    z.object({
      enabled: z.boolean().optional(),
      config: z.record(z.unknown()).optional(),
    }),
  ),
  async (c) => {
    const id = c.req.param('id')
    const input = c.req.valid('json')
    const config = await notifService.updateConfig(id, input)
    if (!config) {
      return c.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'Configuration introuvable' } },
        404,
      )
    }
    return c.json({ ok: true, data: config })
  },
)

notificationRoutes.delete('/config/:id', requireAuth, requireRole('admin'), async (c) => {
  const id = c.req.param('id')
  await notifService.deleteConfig(id)
  return c.json({ ok: true, data: null })
})

// ─── TEST SEND ─────────────────────────────────────────────────

notificationRoutes.post(
  '/test',
  requireAuth,
  requireRole('admin'),
  zValidator(
    'json',
    z.object({
      channel: z.enum(['email', 'ntfy', 'gotify', 'webhook']),
    }),
  ),
  async (c) => {
    const { channel } = c.req.valid('json')
    const configs = await notifService.listConfigs()
    const targetConfig = configs.find((cfg) => cfg.channel === channel && cfg.enabled)

    if (!targetConfig) {
      return c.json(
        {
          ok: false,
          error: {
            code: 'NO_CONFIG',
            message: `Aucune configuration active trouvée pour le canal "${channel}"`,
          },
        },
        400,
      )
    }

    await notifService.sendNotification({
      type: 'system',
      title: 'Test LocaGest',
      message: 'Ceci est une notification de test depuis LocaGest.',
      recipient: 'admin',
    })

    return c.json({ ok: true, data: { sent: true } })
  },
)

// ─── LOGS ──────────────────────────────────────────────────────

notificationRoutes.get('/logs', requireAuth, async (c) => {
  const channel = c.req.query('channel')
  const type = c.req.query('type')
  const status = c.req.query('status')
  const limit = c.req.query('limit') ? Number(c.req.query('limit')) : undefined

  const logs = await notifService.listLogs({ channel, type, status, limit })
  return c.json({ ok: true, data: logs })
})

// ─── AUTOMATIC TRIGGERS ────────────────────────────────────────

notificationRoutes.post('/check', requireAuth, requireRole('admin'), async (c) => {
  try {
    const results = await notifService.runAllChecks()
    return c.json({ ok: true, data: results })
  } catch (err) {
    return c.json(
      { ok: false, error: { code: 'INTERNAL_ERROR', message: (err as Error).message } },
      500,
    )
  }
})

export { notificationRoutes }
