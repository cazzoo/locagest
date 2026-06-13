import { resolve } from 'node:path'
import { config } from 'dotenv'

config({ path: resolve(import.meta.dirname, '../../../.env') })

import { serve } from '@hono/node-server'
import { getMonorepoRoot, initDb } from '@locagest/db'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { authMiddleware } from './middleware/auth.ts'
import { errorHandler } from './middleware/error-handler.ts'
import { aiRoutes } from './routes/ai.ts'
import { auditRoutes } from './routes/audit.ts'
import { authRoutes } from './routes/auth.ts'
import { backupRoutes } from './routes/backup.ts'
import { bilanRoutes } from './routes/bilan.ts'
import { chargesRoutes } from './routes/charges.ts'
import { dashboardRoutes } from './routes/dashboard.ts'
import { depositRoutes } from './routes/deposits.ts'
import { documentImportRoutes } from './routes/document-import.ts'
import { documentRoutes } from './routes/documents.ts'
import { apiRoutes } from './routes/index.ts'
import { inventoryRoutes } from './routes/inventories.ts'
import { irlRoutes } from './routes/irl.ts'
import { latePaymentRoutes } from './routes/late-payments.ts'
import { leaseRoutes } from './routes/leases.ts'
import { legalRoutes } from './routes/legal.ts'
import { letterRoutes } from './routes/letters.ts'
import { notificationRoutes } from './routes/notifications.ts'
import { ownersRoutes } from './routes/owners.ts'
import { propertiesRoutes } from './routes/properties.ts'
import { quittanceRoutes } from './routes/quittance.ts'
import { regularisationRoutes } from './routes/regularisation.ts'
import { rentRoutes } from './routes/rent-payments.ts'
import { reportsRoutes } from './routes/reports.ts'
import { schedulerRoutes } from './routes/scheduler.ts'
import { searchRoutes } from './routes/search.ts'
import { settingsRoutes } from './routes/settings.ts'
import { taxRoutes } from './routes/tax.ts'
import { tenantEmailRoutes } from './routes/tenant-emails.ts'
import { tenantsRoutes } from './routes/tenants.ts'

const PORT = Number(process.env.PORT) || 3001
const HOST = process.env.HOST || 'localhost'

const app = new Hono()

app.use('*', logger())
app.use(
  '/api/*',
  cors({
    origin: [process.env.VITE_API_URL ?? 'http://localhost:5173', 'http://localhost:5173'],
    credentials: true,
  }),
)

app.onError(errorHandler)

app.get('/health', (c) =>
  c.json({ ok: true, data: { status: 'healthy', timestamp: new Date().toISOString() } }),
)

app.use('/api/v1/*', authMiddleware)

app.route('/api/v1', apiRoutes)
app.route('/api/v1/auth', authRoutes)
app.route('/api/v1/bilan', bilanRoutes)
app.route('/api/v1/owners', ownersRoutes)
app.route('/api/v1/properties', propertiesRoutes)
app.route('/api/v1/tenants', tenantsRoutes)
app.route('/api/v1/leases', leaseRoutes)
app.route('/api/v1/rent', rentRoutes)
app.route('/api/v1/quittances', quittanceRoutes)
app.route('/api/v1/regularisation', regularisationRoutes)
app.route('/api/v1/charges', chargesRoutes)
app.route('/api/v1/documents', documentRoutes)
app.route('/api/v1/document-imports', documentImportRoutes)
app.route('/api/v1/inventories', inventoryRoutes)
app.route('/api/v1/notifications', notificationRoutes)
app.route('/api/v1/ai', aiRoutes)
app.route('/api/v1/legal', legalRoutes)
app.route('/api/v1/reports', reportsRoutes)
app.route('/api/v1/search', searchRoutes)
app.route('/api/v1/settings', settingsRoutes)
app.route('/api/v1/tax', taxRoutes)
app.route('/api/v1/backup', backupRoutes)
app.route('/api/v1/dashboard', dashboardRoutes)
app.route('/api/v1/irl', irlRoutes)
app.route('/api/v1/late-payments', latePaymentRoutes)
app.route('/api/v1/letters', letterRoutes)
app.route('/api/v1/deposits', depositRoutes)
app.route('/api/v1/audit', auditRoutes)
app.route('/api/v1/tenant-emails', tenantEmailRoutes)
app.route('/api/v1/scheduler', schedulerRoutes)

async function start(): Promise<void> {
  const db = initDb()

  const { migrate } = await import('drizzle-orm/libsql/migrator')
  const { resolve } = await import('node:path')
  const migrationsPath = resolve(getMonorepoRoot(), 'packages/db/drizzle')
  migrate(db, { migrationsFolder: migrationsPath })
  console.log('[locagest] Database migrated')

  if (process.env.NODE_ENV !== 'production') {
    const { runSeed } = await import('./services/seed.ts')
    const result = await runSeed()
    if (result.seeded.length > 0) {
      console.log(`[locagest] Dev seed: ${result.seeded.join(', ')}`)
    }
  }

  console.log(`[locagest] Starting server on ${HOST}:${PORT}`)
  serve({ fetch: app.fetch, port: PORT, hostname: HOST })
}

start()

export { app }
