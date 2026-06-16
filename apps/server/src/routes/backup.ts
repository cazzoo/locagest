import { readFileSync } from 'node:fs'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as backup from '../services/backup.ts'
import * as dataExport from '../services/data-export.ts'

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
  const buffer = readFileSync(path)
  return c.body(buffer, 200, {
    'Content-Type': 'application/gzip',
    'Content-Disposition': `attachment; filename="${filename}"`,
  })
})

backupRoutes.get('/export/:type', requireAuth, async (c) => {
  const type = c.req.param('type')
  const validTypes = ['properties', 'tenants', 'leases', 'rent-payments', 'charges', 'all'] as const
  if (!validTypes.includes(type as (typeof validTypes)[number])) {
    return c.json(
      { ok: false, error: { code: 'INVALID_TYPE', message: 'Type d export invalide' } },
      400,
    )
  }
  const csv =
    type === 'properties'
      ? await dataExport.exportProperties()
      : type === 'tenants'
        ? await dataExport.exportTenants()
        : type === 'leases'
          ? await dataExport.exportLeases()
          : type === 'rent-payments'
            ? await dataExport.exportRentPayments()
            : type === 'charges'
              ? await dataExport.exportCharges()
              : await dataExport.exportAll()
  return c.body(csv, 200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="locagest-${type}-${new Date().toISOString().slice(0, 10)}.csv"`,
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
