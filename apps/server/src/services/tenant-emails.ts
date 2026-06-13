import { getDb } from '@locagest/db'
import { leases, tenantEmails, tenants } from '@locagest/db/schema'
import { desc, eq, sql } from 'drizzle-orm'
import nodemailer from 'nodemailer'
import { generateId } from '../lib/utils.ts'
import { emailConfigSchema } from './notifications.ts'
import { getSetting } from './settings.ts'

// ─── TYPES ─────────────────────────────────────────────────────

export interface EmailTemplate {
  id: string
  name: string
  category: string
  subject: string
  body: string
}

export interface SendEmailInput {
  tenantId: string
  leaseId?: string
  subject: string
  body: string
  templateId?: string
}

// ─── EMAIL TEMPLATES ───────────────────────────────────────────

export const EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    id: 'rent_reminder',
    name: 'Rappel de loyer',
    category: 'loyer',
    subject: 'Rappel — Loyer du {month} {year}',
    body: `Bonjour {tenantName},

Nous vous rappelons que le loyer du mois de {month} {year} pour le logement situé au {propertyAddress} n'a pas encore été reçu.

Montant dû : {rentAmount} €
Date d'échéance : {dueDate}

Nous vous prions de bien vouloir procéder au règlement dans les meilleurs délais.

En cas de difficulté, n'hésitez pas à nous contacter.

Cordialement,
{ownerName}`,
  },
  {
    id: 'document_request',
    name: 'Demande de document',
    category: 'document',
    subject: 'Documents requis — {propertyAddress}',
    body: `Bonjour {tenantName},

Dans le cadre de la gestion de votre bail pour le logement situé au {propertyAddress}, nous avons besoin des documents suivants :

{documentList}

Merci de nous les transmettre dans les meilleurs délais, soit par email en réponse, soit par courrier.

Cordialement,
{ownerName}`,
  },
  {
    id: 'lease_notice',
    name: 'Notification de bail',
    category: 'bail',
    subject: 'Information concernant votre bail — {propertyAddress}',
    body: `Bonjour {tenantName},

Nous vous informons d'un changement concernant votre bail pour le logement situé au {propertyAddress} :

{noticeContent}

N'hésitez pas à nous contacter pour toute question.

Cordialement,
{ownerName}`,
  },
  {
    id: 'welcome',
    name: 'Bienvenue',
    category: 'bail',
    subject: 'Bienvenue dans votre nouveau logement — {propertyAddress}',
    body: `Bonjour {tenantName},

Bienvenue dans votre nouveau logement situé au {propertyAddress} !

Nous espérons que vous vous y sentirez bien. Voici quelques informations pratiques :

- Loyer mensuel : {rentAmount} €
- Charges mensuelles : {chargesAmount} €
- Dépôt de garantie : {depositAmount} €
- Date de début de bail : {leaseStart}

Pour toute question ou demande d'intervention, n'hésitez pas à nous contacter par email ou par téléphone.

Cordialement,
{ownerName}`,
  },
  {
    id: 'charge_regularization',
    name: 'Régularisation des charges',
    category: 'charges',
    subject: 'Régularisation annuelle des charges — {propertyAddress}',
    body: `Bonjour {tenantName},

Conformément à l'article 23 de la loi du 6 juillet 1989, nous vous informons de la régularisation annuelle des charges pour le logement situé au {propertyAddress}.

Période : {period}
Total charges provisionnées : {provisionedAmount} €
Total charges réelles : {actualAmount} €
{balanceLine}

Le détail des charges est disponible sur demande. En cas de contestation, vous disposez d'un délai d'un mois pour nous contacter.

Cordialement,
{ownerName}`,
  },
  {
    id: 'maintenance',
    name: 'Intervention technique',
    category: 'technique',
    subject: 'Intervention prévue — {propertyAddress}',
    body: `Bonjour {tenantName},

Nous vous informons qu'une intervention technique est prévue dans votre logement situé au {propertyAddress}.

Date de l'intervention : {interventionDate}
Nature de l'intervention : {interventionType}
Intervenant : {intervenantName}

Merci de bien vouloir vous assurer de l'accès au logement à cette date. En cas d'impossibilité, merci de nous contacter rapidement pour convenir d'un autre créneau.

Cordialement,
{ownerName}`,
  },
]

// ─── SMTP HELPER ───────────────────────────────────────────────

type EmailConfig = {
  host: string
  port?: number
  secure?: boolean
  user: string
  pass: string
  from: string
}

async function getSmtpConfig(): Promise<
  { ok: true; config: EmailConfig } | { ok: false; error: string }
> {
  const raw = await getSetting('notification_email')
  if (!raw) {
    return {
      ok: false,
      error: 'SMTP non configuré. Configurez le canal email dans Paramètres > Notifications.',
    }
  }

  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(raw) as Record<string, unknown>
  } catch {
    return { ok: false, error: 'Configuration SMTP invalide' }
  }

  const cfg = emailConfigSchema.safeParse(parsed)
  if (!cfg.success) return { ok: false, error: 'Configuration SMTP invalide' }

  return { ok: true, config: cfg.data }
}

async function sendViaSmtp(
  to: string,
  subject: string,
  textBody: string,
  htmlBody: string,
): Promise<{ ok: true; fromEmail: string } | { ok: false; error: string }> {
  const smtp = await getSmtpConfig()
  if (!smtp.ok) return smtp

  const { host, port, secure, user, pass, from: fromEmail } = smtp.config

  try {
    const transporter = nodemailer.createTransport({
      host,
      port: port ?? 587,
      secure: secure ?? false,
      auth: { user, pass },
    })

    await transporter.sendMail({
      from: `"LocaGest" <${fromEmail}>`,
      to,
      subject,
      text: textBody,
      html: htmlBody,
    })

    return { ok: true, fromEmail }
  } catch (err) {
    return { ok: false, error: (err as Error).message }
  }
}

// ─── TEMPLATE VARIABLE SUBSTITUTION ───────────────────────────

export function applyTemplate(
  template: EmailTemplate,
  vars: Record<string, string>,
): { subject: string; body: string } {
  let subject = template.subject
  let body = template.body
  for (const [key, value] of Object.entries(vars)) {
    const placeholder = `{${key}}`
    subject = subject.replaceAll(placeholder, value)
    body = body.replaceAll(placeholder, value)
  }
  return { subject, body }
}

// ─── HTML EMAIL BUILDER ────────────────────────────────────────

function buildHtmlEmail(subject: string, body: string): string {
  const escapedBody = body
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('\n', '<br>')

  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#333">
  <div style="background:#2563eb;color:#fff;padding:20px;border-radius:8px 8px 0 0">
    <h1 style="margin:0;font-size:20px">LocaGest</h1>
    <p style="margin:4px 0 0;opacity:0.9;font-size:14px">Message de votre gestionnaire</p>
  </div>
  <div style="border:1px solid #e5e7eb;border-top:none;padding:20px;border-radius:0 0 8px 8px">
    <h2 style="margin:0 0 12px;font-size:18px;color:#111">${subject}</h2>
    <div style="margin:0;line-height:1.6">${escapedBody}</div>
  </div>
  <p style="margin-top:16px;font-size:12px;color:#999;text-align:center">
    Message envoyé via LocaGest
  </p>
</body>
</html>`
}

// ─── SERVICE FUNCTIONS ─────────────────────────────────────────

export async function getTemplates(): Promise<EmailTemplate[]> {
  return EMAIL_TEMPLATES
}

export async function listTenantEmails(
  tenantId: string,
  options?: { limit?: number; offset?: number },
): Promise<Array<typeof tenantEmails.$inferSelect>> {
  const db = getDb()
  const limit = Math.min(options?.limit ?? 50, 200)
  const offset = options?.offset ?? 0

  return db
    .select()
    .from(tenantEmails)
    .where(eq(tenantEmails.tenantId, tenantId))
    .orderBy(desc(tenantEmails.sentAt))
    .limit(limit)
    .offset(offset)
}

export async function sendTenantEmail(
  input: SendEmailInput,
  _actorName?: string,
): Promise<{ ok: true; email: typeof tenantEmails.$inferSelect } | { ok: false; error: string }> {
  const db = getDb()
  const now = new Date()

  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, input.tenantId)).limit(1)

  if (!tenant) return { ok: false, error: 'Locataire introuvable' }
  if (!tenant.email) {
    return {
      ok: false,
      error: `Aucune adresse email pour ${tenant.firstName} ${tenant.lastName}`,
    }
  }

  const result = await sendViaSmtp(
    tenant.email,
    input.subject,
    input.body,
    buildHtmlEmail(input.subject, input.body),
  )

  const id = generateId()
  const status = result.ok ? 'sent' : 'failed'

  const [email] = await db
    .insert(tenantEmails)
    .values({
      id,
      tenantId: input.tenantId,
      leaseId: input.leaseId ?? null,
      subject: input.subject,
      body: input.body,
      templateId: input.templateId ?? null,
      status,
      fromEmail: result.ok ? result.fromEmail : 'unknown',
      toEmail: tenant.email,
      sentAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .returning()

  return { ok: result.ok, email }
}

export async function markAsReplied(id: string): Promise<typeof tenantEmails.$inferSelect | null> {
  const db = getDb()
  const now = new Date()

  const [existing] = await db.select().from(tenantEmails).where(eq(tenantEmails.id, id)).limit(1)

  if (!existing) return null
  if (existing.status === 'replied') return existing

  const [updated] = await db
    .update(tenantEmails)
    .set({ status: 'replied', repliedAt: now, updatedAt: now })
    .where(eq(tenantEmails.id, id))
    .returning()

  return updated
}

export async function deleteTenantEmail(id: string): Promise<boolean> {
  const db = getDb()
  const result = await db.delete(tenantEmails).where(eq(tenantEmails.id, id))
  return (result as { rowsAffected?: number }).rowsAffected !== 0
}

export async function getEmailStats(tenantId: string): Promise<{
  total: number
  sent: number
  replied: number
  failed: number
}> {
  const db = getDb()

  const rows = await db
    .select({
      status: tenantEmails.status,
      count: sql<number>`count(*)`,
    })
    .from(tenantEmails)
    .where(eq(tenantEmails.tenantId, tenantId))
    .groupBy(tenantEmails.status)

  const stats = { total: 0, sent: 0, replied: 0, failed: 0 }
  for (const row of rows) {
    const c = row.count as number
    stats.total += c
    if (row.status === 'sent' || row.status === 'delivered') stats.sent += c
    if (row.status === 'replied') stats.replied += c
    if (row.status === 'failed') stats.failed += c
  }

  return stats
}

export async function getTenantContextForTemplate(
  tenantId: string,
  leaseId?: string,
): Promise<Record<string, string>> {
  const db = getDb()

  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1)

  if (!tenant) return {}

  const vars: Record<string, string> = {
    tenantName: `${tenant.firstName} ${tenant.lastName}`,
    tenantEmail: tenant.email,
    tenantPhone: tenant.phone ?? '—',
  }

  if (leaseId) {
    const [lease] = await db.select().from(leases).where(eq(leases.id, leaseId)).limit(1)

    if (lease) {
      vars.leaseRef = lease.leaseRef ?? lease.id
      vars.rentAmount = `${(lease.rentAmount / 100).toFixed(2)}`
      vars.chargesAmount = `${(lease.chargesAmount / 100).toFixed(2)}`
      vars.depositAmount = `${(lease.depositAmount / 100).toFixed(2)}`
      if (lease.startDate) {
        vars.leaseStart = new Date(lease.startDate).toLocaleDateString('fr-FR')
      }
    }
  }

  return vars
}
