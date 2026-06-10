import { createReadStream } from 'node:fs'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as backup from '../services/backup.ts'

const backupRoutes = new Hono()

backupRoutes.get('/', requireAuth, requireRole('admin'), async (c) => {
  const list = await backup.listBackups()
  return c.json({ ok: true, data: list })
})

backupRoutes.post('/', requireAuth, requireRole('admin'), async (c) => {
  const result = await backup.createBackup()
  return c.json({ ok: true, data: result }, 201)
})

backupRoutes.get('/download/:filename', requireAuth, requireRole('admin'), async (c) => {
  const filename = c.req.param('filename')
  const path = await backup.getBackupPath(filename)
  if (!path) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'Sauvegarde introuvable' } },
      404,
    )
  }
  const stream = createReadStream(path)
  return c.body(stream as unknown as ReadableStream, 200, {
    'Content-Type': 'application/gzip',
    'Content-Disposition': `attachment; filename="${filename}"`,
  })
})

backupRoutes.post(
  '/restore',
  requireAuth,
  requireRole('admin'),
  zValidator('json', z.object({ filename: z.string().min(1) })),
  async (c) => {
    const { filename } = c.req.valid('json')
    const result = await backup.restoreBackup(filename)
    if (!result.ok) {
      return c.json(
        {
          ok: false,
          error: { code: 'RESTORE_ERROR', message: result.error ?? 'Erreur de restauration' },
        },
        400,
      )
    }
    return c.json({ ok: true, data: { restored: true } })
  },
)

backupRoutes.delete('/:filename', requireAuth, requireRole('admin'), async (c) => {
  const filename = c.req.param('filename')
  const ok = await backup.deleteBackup(filename)
  if (!ok) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'Sauvegarde introuvable' } },
      404,
    )
  }
  return c.json({ ok: true, data: { deleted: true } })
})

export { backupRoutes }
