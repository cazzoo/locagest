import { getDb } from '@locagest/db'
import {
  documents,
  leases,
  notificationConfig,
  notificationsLog,
  properties,
  rentPayments,
  tenants,
} from '@locagest/db/schema'
import { and, desc, eq, gt, lt } from 'drizzle-orm'
import nodemailer from 'nodemailer'
import { z } from 'zod'
import { generateId } from '../lib/utils.ts'

// ─── CONFIG VALIDATION SCHEMAS ────────────────────────────────

const ntfyConfigSchema = z.object({
  url: z.string().min(1, 'URL requise'),
  topic: z.string().min(1, 'Topic requis'),
  token: z.string().optional(),
  priority: z.string().optional(),
})

const gotifyConfigSchema = z.object({
  url: z.string().min(1, 'URL requise'),
  token: z.string().min(1, 'Token requis'),
  priority: z.number().optional(),
})

export const emailConfigSchema = z.object({
  host: z.string().min(1, 'Hôte SMTP requis'),
  port: z.number().int().optional(),
  secure: z.boolean().optional(),
  user: z.string().min(1, 'Utilisateur SMTP requis'),
  pass: z.string().min(1, 'Mot de passe SMTP requis'),
  from: z.string().min(1, 'Adresse expéditeur requise'),
})

const webhookConfigSchema = z.object({
  url: z.string().min(1, 'URL requise'),
  secret: z.string().optional(),
})

const configSchemas: Record<string, z.ZodType> = {
  ntfy: ntfyConfigSchema,
  gotify: gotifyConfigSchema,
  email: emailConfigSchema,
  webhook: webhookConfigSchema,
}

function validateConfig(channel: string, raw: Record<string, unknown>): Record<string, unknown> {
  const schema = configSchemas[channel]
  if (!schema) return raw
  return schema.parse(raw)
}

// ─── TYPES ─────────────────────────────────────────────────────

export type NotificationChannel = 'email' | 'ntfy' | 'gotify' | 'webhook'
export type NotificationType =
  | 'reminder'
  | 'legal_update'
  | 'document_expiry'
  | 'rent_late'
  | 'rent_revision'
  | 'lease_event'
  | 'task'
  | 'system'

export interface NotificationPayload {
  type: NotificationType
  title: string
  message: string
  recipient: string
  entityType?: string
  entityId?: string
}

export interface NotificationChannelConfig {
  id: string
  channel: NotificationChannel
  enabled: boolean
  config: Record<string, unknown>
}

interface NotificationResult {
  success: boolean
  error?: string
}

// ─── ADAPTER INTERFACE ─────────────────────────────────────────

interface NotificationAdapter {
  send(
    payload: NotificationPayload,
    channelConfig: Record<string, unknown>,
  ): Promise<NotificationResult>
}

// ─── NTFY ADAPTER ──────────────────────────────────────────────

const ntfyAdapter: NotificationAdapter = {
  async send(payload, channelConfig) {
    const cfg = ntfyConfigSchema.safeParse(channelConfig)
    if (!cfg.success) return { success: false, error: 'Configuration ntfy invalide' }
    const { url, topic, token, priority } = cfg.data

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'text/plain; charset=utf-8',
        Title: payload.title,
        Priority: priority ?? 'default',
        Tags: payload.type,
      }
      if (token) headers.Authorization = `Bearer ${token}`

      const res = await fetch(`${url}/${topic}`, {
        method: 'POST',
        headers,
        body: payload.message,
      })

      if (!res.ok) {
        return { success: false, error: `ntfy error: ${res.status}` }
      }
      return { success: true }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  },
}

// ─── GOTIFY ADAPTER ────────────────────────────────────────────

const gotifyAdapter: NotificationAdapter = {
  async send(payload, channelConfig) {
    const cfg = gotifyConfigSchema.safeParse(channelConfig)
    if (!cfg.success) return { success: false, error: 'Configuration Gotify invalide' }
    const { url, token, priority } = cfg.data

    try {
      const res = await fetch(`${url}/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Gotify-Key': token,
        },
        body: JSON.stringify({
          title: payload.title,
          message: payload.message,
          priority: priority ?? 5,
        }),
      })

      if (!res.ok) {
        return { success: false, error: `Gotify error: ${res.status}` }
      }
      return { success: true }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  },
}

// ─── EMAIL ADAPTER ─────────────────────────────────────────────

const emailAdapter: NotificationAdapter = {
  async send(payload, channelConfig) {
    const cfg = emailConfigSchema.safeParse(channelConfig)
    if (!cfg.success) return { success: false, error: 'Configuration SMTP invalide' }
    const { host, port, secure, user, pass, from: fromEmail } = cfg.data

    try {
      const transporter = nodemailer.createTransport({
        host,
        port: port ?? 587,
        secure: secure ?? false,
        auth: { user, pass },
      })

      await transporter.sendMail({
        from: `"LocaGest" <${fromEmail}>`,
        to: payload.recipient,
        subject: payload.title,
        text: payload.message,
        html: buildEmailHtml(payload),
      })

      return { success: true }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  },
}

// ─── WEBHOOK ADAPTER ───────────────────────────────────────────

const webhookAdapter: NotificationAdapter = {
  async send(payload, channelConfig) {
    const cfg = webhookConfigSchema.safeParse(channelConfig)
    if (!cfg.success) return { success: false, error: 'Configuration webhook invalide' }
    const { url, secret } = cfg.data

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (secret) headers['X-Webhook-Secret'] = secret

      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          type: payload.type,
          title: payload.title,
          message: payload.message,
          recipient: payload.recipient,
          entityType: payload.entityType,
          entityId: payload.entityId,
          timestamp: new Date().toISOString(),
        }),
      })

      if (!res.ok) {
        return { success: false, error: `Webhook error: ${res.status}` }
      }
      return { success: true }
    } catch (err) {
      return { success: false, error: (err as Error).message }
    }
  },
}

// ─── ADAPTER REGISTRY ──────────────────────────────────────────

const adapters: Record<NotificationChannel, NotificationAdapter> = {
  ntfy: ntfyAdapter,
  gotify: gotifyAdapter,
  email: emailAdapter,
  webhook: webhookAdapter,
}

// ─── EMAIL TEMPLATE BUILDER ────────────────────────────────────

function buildEmailHtml(payload: NotificationPayload): string {
  const typeLabels: Record<NotificationType, string> = {
    reminder: 'Rappel',
    legal_update: 'Mise à jour légale',
    document_expiry: 'Expiration de document',
    rent_late: 'Loyer en retard',
    rent_revision: 'Révision de loyer',
    lease_event: 'Événement de bail',
    task: 'Tâche',
    system: 'Système',
  }

  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#333">
  <div style="background:#2563eb;color:#fff;padding:20px;border-radius:8px 8px 0 0">
    <h1 style="margin:0;font-size:20px">LocaGest</h1>
    <p style="margin:4px 0 0;opacity:0.9;font-size:14px">${typeLabels[payload.type]}</p>
  </div>
  <div style="border:1px solid #e5e7eb;border-top:none;padding:20px;border-radius:0 0 8px 8px">
    <h2 style="margin:0 0 12px;font-size:18px;color:#111">${payload.title}</h2>
    <p style="margin:0;line-height:1.6;white-space:pre-wrap">${payload.message}</p>
  </div>
  <p style="margin-top:16px;font-size:12px;color:#999;text-align:center">
    Notification automatique de LocaGest
  </p>
</body>
</html>`
}

// ─── CONFIG CRUD ───────────────────────────────────────────────

export async function listConfigs(): Promise<NotificationChannelConfig[]> {
  const db = getDb()
  const rows = await db
    .select()
    .from(notificationConfig)
    .orderBy(desc(notificationConfig.createdAt))
  return rows.map((row) => ({
    id: row.id,
    channel: row.channel as NotificationChannel,
    enabled: row.enabled,
    config: validateConfig(row.channel, JSON.parse(row.config) as Record<string, unknown>),
  }))
}

export async function getConfig(id: string): Promise<NotificationChannelConfig | null> {
  const db = getDb()
  const [row] = await db
    .select()
    .from(notificationConfig)
    .where(eq(notificationConfig.id, id))
    .limit(1)
  if (!row) return null
  return {
    id: row.id,
    channel: row.channel as NotificationChannel,
    enabled: row.enabled,
    config: validateConfig(row.channel, JSON.parse(row.config) as Record<string, unknown>),
  }
}

export async function createConfig(input: {
  channel: NotificationChannel
  enabled: boolean
  config: Record<string, unknown>
}): Promise<NotificationChannelConfig> {
  const db = getDb()
  const id = generateId()
  const now = new Date()

  await db.insert(notificationConfig).values({
    id,
    channel: input.channel,
    enabled: input.enabled,
    config: JSON.stringify(input.config),
    createdAt: now,
    updatedAt: now,
  })

  const result = await getConfig(id)
  if (!result) throw new Error('Failed to create notification config')
  return result
}

export async function updateConfig(
  id: string,
  input: {
    enabled?: boolean
    config?: Record<string, unknown>
  },
): Promise<NotificationChannelConfig | null> {
  const db = getDb()
  const updates: Record<string, unknown> = { updatedAt: new Date() }
  if (input.enabled !== undefined) updates.enabled = input.enabled
  if (input.config !== undefined) updates.config = JSON.stringify(input.config)

  await db.update(notificationConfig).set(updates).where(eq(notificationConfig.id, id))
  return getConfig(id)
}

export async function deleteConfig(id: string): Promise<void> {
  const db = getDb()
  await db.delete(notificationConfig).where(eq(notificationConfig.id, id))
}

// ─── SEND NOTIFICATION ─────────────────────────────────────────

export async function sendNotification(payload: NotificationPayload): Promise<void> {
  const configs = await listConfigs()
  const enabledConfigs = configs.filter((c) => c.enabled)

  for (const config of enabledConfigs) {
    const adapter = adapters[config.channel]
    if (!adapter) continue

    const result = await adapter.send(payload, config.config)
    await logNotification({
      channel: config.channel,
      type: payload.type,
      title: payload.title,
      message: payload.message,
      recipient: payload.recipient,
      entityType: payload.entityType,
      entityId: payload.entityId,
      status: result.success ? 'sent' : 'failed',
    })
  }
}

// ─── NOTIFICATION LOG ──────────────────────────────────────────

async function logNotification(input: {
  channel: string
  type: NotificationType
  title: string
  message: string
  recipient: string
  entityType?: string
  entityId?: string
  status: 'sent' | 'failed'
}): Promise<void> {
  const db = getDb()
  await db.insert(notificationsLog).values({
    id: generateId(),
    channel: input.channel,
    type: input.type,
    title: input.title,
    message: input.message,
    recipient: input.recipient,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    status: input.status,
    sentAt: new Date(),
  })
}

export async function listLogs(filters?: {
  channel?: string
  type?: string
  status?: string
  limit?: number
}) {
  const db = getDb()
  const conditions = []
  if (filters?.channel) conditions.push(eq(notificationsLog.channel, filters.channel))
  if (filters?.type)
    conditions.push(
      eq(
        notificationsLog.type,
        filters.type as
          | 'reminder'
          | 'legal_update'
          | 'document_expiry'
          | 'rent_late'
          | 'rent_revision'
          | 'lease_event'
          | 'task'
          | 'system',
      ),
    )
  if (filters?.status)
    conditions.push(eq(notificationsLog.status, filters.status as 'sent' | 'failed' | 'pending'))

  const limit = filters?.limit ?? 50

  if (conditions.length > 0) {
    return db
      .select()
      .from(notificationsLog)
      .where(and(...conditions))
      .orderBy(desc(notificationsLog.sentAt))
      .limit(limit)
  }
  return db.select().from(notificationsLog).orderBy(desc(notificationsLog.sentAt)).limit(limit)
}

// ─── AUTOMATIC TRIGGERS ────────────────────────────────────────

export async function checkAndNotifyRentLate(): Promise<number> {
  const db = getDb()

  const now = new Date()
  const overduePayments = await db
    .select({
      payment: rentPayments,
      lease: leases,
      tenant: tenants,
      property: properties,
    })
    .from(rentPayments)
    .innerJoin(leases, eq(rentPayments.leaseId, leases.id))
    .innerJoin(tenants, eq(leases.tenantId, tenants.id))
    .innerJoin(properties, eq(leases.propertyId, properties.id))
    .where(and(eq(rentPayments.status, 'pending'), lt(rentPayments.dueDate, now)))

  let count = 0
  for (const { payment, tenant, property } of overduePayments) {
    if (!tenant.email) continue

    const amount = payment.amount / 100
    await sendNotification({
      type: 'rent_late',
      title: `Loyer en retard — ${property.name}`,
      message: `Le loyer de ${amount.toFixed(2)}€ pour ${property.name} (échéance du ${payment.dueDate?.toLocaleDateString('fr-FR') ?? 'N/A'}) n'a pas été reçu.`,
      recipient: tenant.email,
      entityType: 'lease',
      entityId: payment.leaseId,
    })
    count++
  }
  return count
}

export async function checkAndNotifyDocumentExpiry(): Promise<number> {
  const db = getDb()

  const thirtyDaysFromNow = new Date()
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30)

  const expiringDocs = await db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.status, 'valid'),
        gt(documents.expiryDate, new Date()),
        lt(documents.expiryDate, thirtyDaysFromNow),
      ),
    )

  let count = 0
  for (const doc of expiringDocs) {
    await sendNotification({
      type: 'document_expiry',
      title: `Document expirant bientôt — ${doc.label}`,
      message: `Le document "${doc.label}" (catégorie: ${doc.category}) expire le ${doc.expiryDate?.toLocaleDateString('fr-FR') ?? 'N/A'}. Pensez à le renouveler.`,
      recipient: 'admin',
      entityType: doc.entityType ?? undefined,
      entityId: doc.entityId,
    })
    count++
  }
  return count
}

export async function checkAndNotifyLeaseEvents(): Promise<number> {
  const db = getDb()

  const thirtyDaysFromNow = new Date()
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30)

  const expiringLeases = await db
    .select({
      lease: leases,
      tenant: tenants,
      property: properties,
    })
    .from(leases)
    .innerJoin(tenants, eq(leases.tenantId, tenants.id))
    .innerJoin(properties, eq(leases.propertyId, properties.id))
    .where(
      and(
        eq(leases.status, 'active'),
        lt(leases.endDate, thirtyDaysFromNow),
        gt(leases.endDate, new Date()),
      ),
    )

  let count = 0
  for (const { lease, tenant, property } of expiringLeases) {
    await sendNotification({
      type: 'lease_event',
      title: `Bail expirant bientôt — ${property.name}`,
      message: `Le bail pour ${tenant.firstName} ${tenant.lastName} à ${property.name} expire le ${lease.endDate?.toLocaleDateString('fr-FR') ?? 'N/A'}. Envisagez un renouvellement ou un état des lieux de sortie.`,
      recipient: tenant.email ?? 'admin',
      entityType: 'lease',
      entityId: lease.id,
    })
    count++
  }
  return count
}

export async function runAllChecks(): Promise<{
  rentLate: number
  documentExpiry: number
  leaseEvents: number
}> {
  const safeRun = async (fn: () => Promise<number>) => {
    try {
      return await fn()
    } catch {
      return 0
    }
  }
  const [rentLate, documentExpiry, leaseEvents] = await Promise.all([
    safeRun(checkAndNotifyRentLate),
    safeRun(checkAndNotifyDocumentExpiry),
    safeRun(checkAndNotifyLeaseEvents),
  ])
  return { rentLate, documentExpiry, leaseEvents }
}
