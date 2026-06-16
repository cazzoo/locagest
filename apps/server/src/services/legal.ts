import { createHash } from 'node:crypto'
import { getDb } from '@locagest/db'
import { legalUpdates } from '@locagest/db/schema'
import { generateText } from 'ai'
import { and, desc, eq, inArray } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'
import { buildModel, getLlmConfig } from './ai.ts'
import { getSetting, setSetting } from './settings.ts'

const EXTERNAL_API_TIMEOUT_MS = 15_000

const RSS_FEEDS = [
  {
    source: 'service-public.fr' as const,
    url: 'https://www.service-public.gouv.fr/abonnements/rss/actu-actualites-particuliers.rss',
    label: 'Service-Public.fr — Logement',
  },
  {
    source: 'legifrance' as const,
    url: 'https://legifrss.org/latest?nature=loi,ordonnance,decret,arrete&q=logement+bail+location',
    label: 'Legifrance — Textes en vigueur',
  },
  {
    source: 'anil' as const,
    url: 'https://legifrss.org/latest?nature=decret,arrete&q=loyer+charges+locataire',
    label: 'ANIL — Actualités',
  },
]

const LEGAL_SYSTEM_PROMPT = `Tu es un expert en droit locatif français. Tu analyses les changements législatifs et réglementaires liés à la location immobilière en France.

Tu dois :
- Identifier si le changement concerne la location immobilière (bail d'habitation, loyer, charges, dépôt de garantie, état des lieux, expulsion, assurance, DPE, etc.)
- Évaluer l'impact pour les bailleurs (info = informationnel, minor = changement mineur, major = changement important nécessitant une action, critical = changement urgent)
- Recommander des actions concrètes pour le bailleur
- Catégoriser le changement (rent, deposit, eviction, maintenance, insurance, tax, dpe, lease_type, other)

Réponds TOUJOURS en français, de manière claire et concise.`

export type LegalSource = 'service-public.fr' | 'legifrance' | 'anil' | 'manual'
export type LegalCategory =
  | 'rent'
  | 'deposit'
  | 'eviction'
  | 'maintenance'
  | 'insurance'
  | 'tax'
  | 'dpe'
  | 'lease_type'
  | 'other'
export type LegalImpact = 'info' | 'minor' | 'major' | 'critical'
export type LegalStatus = 'detected' | 'reviewed' | 'approved' | 'dismissed' | 'applied'

export interface LegalUpdateRow {
  id: string
  source: LegalSource
  sourceUrl: string | null
  title: string
  summary: string
  fullContent: string | null
  category: LegalCategory
  effectiveDate: Date | null
  impactLevel: LegalImpact
  affectedAreas: string[] | null
  aiAnalysis: string | null
  aiRecommendation: string | null
  status: LegalStatus
  reviewedBy: string | null
  reviewedAt: Date | null
  appliedChanges: Record<string, unknown> | null
  detectedAt: Date
  updatedAt: Date
}

function hashContent(content: string): string {
  return createHash('sha256').update(content).digest('hex')
}

function stripHtml(html: string): string {
  return html
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

interface RssItem {
  title: string
  link: string
  description: string
  pubDate: string
  content: string
}

function parseRssItems(xml: string): RssItem[] {
  const items: RssItem[] = []
  const itemRegex = /<(?:item|entry)[\s>]([\s\S]*?)<\/(?:item|entry)>/gi

  let match: RegExpExecArray | null = itemRegex.exec(xml)
  while (match !== null) {
    const block = match[1]
    const getTag = (tag: string): string => {
      const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i')
      const m = block.match(re)
      return m ? stripHtml(m[1]).trim() : ''
    }
    const getAttr = (tag: string, attr: string): string => {
      const re = new RegExp(`<${tag}[^>]*${attr}=["']([^"']*)["']`, 'i')
      const m = block.match(re)
      return m ? m[1].trim() : ''
    }

    const link = getTag('link') || getAttr('link', 'href')
    const description = getTag('description') || getTag('summary')
    const contentEncoded = getTag('content:encoded') || getTag('content')

    if (getTag('title')) {
      items.push({
        title: getTag('title'),
        link,
        description,
        pubDate: getTag('pubDate') || getTag('published') || getTag('updated') || getTag('dc:date'),
        content: contentEncoded || description,
      })
    }

    match = itemRegex.exec(xml)
  }

  return items
}

async function fetchFeed(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(EXTERNAL_API_TIMEOUT_MS),
      redirect: 'follow',
      headers: {
        'User-Agent': 'LocaGest/1.0 (French Rental Property Management)',
        Accept: 'application/rss+xml, application/xml, text/xml, application/atom+xml, */*',
      },
    })
    if (!res.ok) return null
    return await res.text()
  } catch {
    return null
  }
}

async function getKnownHashes(): Promise<Map<string, string>> {
  const stored = await getSetting('legal_known_hashes')
  if (!stored) return new Map()
  try {
    const parsed = JSON.parse(stored) as Record<string, string>
    return new Map(Object.entries(parsed))
  } catch {
    return new Map()
  }
}

async function saveKnownHashes(hashes: Map<string, string>): Promise<void> {
  const obj: Record<string, string> = {}
  for (const [k, v] of hashes) obj[k] = v
  await setSetting('legal_known_hashes', JSON.stringify(obj))
}

async function analyzeWithLlm(
  title: string,
  description: string,
  content: string,
): Promise<{
  isRelevant: boolean
  category: LegalCategory
  impactLevel: LegalImpact
  summary: string
  aiAnalysis: string
  aiRecommendation: string
  affectedAreas: string[]
} | null> {
  const config = await getLlmConfig()
  if (!config) return null

  const textToAnalyze = content || description || title
  const truncated = textToAnalyze.length > 4000 ? textToAnalyze.slice(0, 4000) : textToAnalyze

  const result = await generateText({
    model: buildModel(config),
    system: LEGAL_SYSTEM_PROMPT,
    prompt: `Analyse ce texte juridique/réglementaire et détermine s'il concerne la location immobilière en France.

Titre : ${title}
Description : ${description}
Contenu : ${truncated}

Réponds au format JSON strict (pas de markdown, pas de backticks) :
{
  "isRelevant": true/false,
  "category": "rent|deposit|eviction|maintenance|insurance|tax|dpe|lease_type|other",
  "impactLevel": "info|minor|major|critical",
  "summary": "résumé en 2-3 phrases",
  "aiAnalysis": "analyse détaillée du changement et ses implications",
  "aiRecommendation": "actions concrètes recommandées pour le bailleur",
  "affectedAreas": ["bail", "loyer", "charges", etc.]
}

Si le texte ne concerne PAS la location immobilière, mets isRelevant à false et les autres champs à des valeurs par défaut.`,
    temperature: 0.3,
  })

  try {
    const cleaned = result.text
      .replace(/```json\n?/g, '')
      .replace(/```\n?/g, '')
      .trim()
    return JSON.parse(cleaned) as typeof result
  } catch {
    return null
  }
}

// ─── RSS MONITORING ────────────────────────────────────────────

export interface MonitoringResult {
  checked: number
  newItems: number
  errors: string[]
}

export async function runLegalMonitoring(): Promise<MonitoringResult> {
  const result: MonitoringResult = { checked: 0, newItems: 0, errors: [] }
  const knownHashes = await getKnownHashes()
  const newHashes = new Map(knownHashes)

  for (const feed of RSS_FEEDS) {
    const xml = await fetchFeed(feed.url)
    if (!xml) {
      result.errors.push(`Failed to fetch ${feed.label}`)
      continue
    }

    const items = parseRssItems(xml)
    result.checked += items.length

    for (const item of items) {
      const contentHash = hashContent(`${item.title}|${item.link}|${item.description}`)

      if (knownHashes.has(contentHash)) continue

      newHashes.set(contentHash, new Date().toISOString())

      const analysis = await analyzeWithLlm(item.title, item.description, item.content)
      if (!analysis?.isRelevant) continue

      const db = getDb()
      const now = new Date()
      await db.insert(legalUpdates).values({
        id: generateId(),
        source: feed.source,
        sourceUrl: item.link || null,
        title: item.title,
        summary: analysis.summary,
        fullContent: (item.content || item.description).slice(0, 50000) || null,
        category: analysis.category,
        effectiveDate: item.pubDate ? new Date(item.pubDate) : null,
        impactLevel: analysis.impactLevel,
        affectedAreas: JSON.stringify(analysis.affectedAreas),
        aiAnalysis: analysis.aiAnalysis,
        aiRecommendation: analysis.aiRecommendation,
        status: 'detected',
        detectedAt: now,
        updatedAt: now,
      })

      result.newItems++
    }
  }

  await saveKnownHashes(newHashes)
  return result
}

// ─── CRUD ──────────────────────────────────────────────────────

export async function listLegalUpdates(filters?: {
  status?: LegalStatus
  category?: LegalCategory
  impactLevel?: LegalImpact
}): Promise<LegalUpdateRow[]> {
  const db = getDb()
  const conditions = []
  if (filters?.status) conditions.push(eq(legalUpdates.status, filters.status))
  if (filters?.category) conditions.push(eq(legalUpdates.category, filters.category))
  if (filters?.impactLevel) conditions.push(eq(legalUpdates.impactLevel, filters.impactLevel))

  const rows = await db
    .select()
    .from(legalUpdates)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(legalUpdates.detectedAt))

  return rows.map((r) => ({
    ...r,
    source: r.source as LegalSource,
    category: r.category as LegalCategory,
    impactLevel: r.impactLevel as LegalImpact,
    status: r.status as LegalStatus,
    affectedAreas: r.affectedAreas ? (JSON.parse(r.affectedAreas) as string[]) : null,
    appliedChanges: r.appliedChanges
      ? (JSON.parse(r.appliedChanges) as Record<string, unknown>)
      : null,
  }))
}

export async function getLegalUpdate(id: string): Promise<LegalUpdateRow | null> {
  const db = getDb()
  const [row] = await db.select().from(legalUpdates).where(eq(legalUpdates.id, id)).limit(1)
  if (!row) return null
  return {
    ...row,
    source: row.source as LegalSource,
    category: row.category as LegalCategory,
    impactLevel: row.impactLevel as LegalImpact,
    status: row.status as LegalStatus,
    affectedAreas: row.affectedAreas ? (JSON.parse(row.affectedAreas) as string[]) : null,
    appliedChanges: row.appliedChanges
      ? (JSON.parse(row.appliedChanges) as Record<string, unknown>)
      : null,
  }
}

export async function createManualUpdate(input: {
  title: string
  summary: string
  fullContent?: string
  sourceUrl?: string
  category: LegalCategory
  impactLevel: LegalImpact
  effectiveDate?: Date
  affectedAreas?: string[]
}): Promise<LegalUpdateRow> {
  const db = getDb()
  const now = new Date()
  const row = {
    id: generateId(),
    source: 'manual' as const,
    sourceUrl: input.sourceUrl ?? null,
    title: input.title,
    summary: input.summary,
    fullContent: input.fullContent ?? null,
    category: input.category,
    effectiveDate: input.effectiveDate ?? null,
    impactLevel: input.impactLevel,
    affectedAreas: input.affectedAreas ? JSON.stringify(input.affectedAreas) : null,
    aiAnalysis: null,
    aiRecommendation: null,
    status: 'detected' as const,
    detectedAt: now,
    updatedAt: now,
  }
  await db.insert(legalUpdates).values(row)
  return { ...row, reviewedBy: null, reviewedAt: null, appliedChanges: null }
}

export async function updateLegalUpdateStatus(
  id: string,
  status: LegalStatus,
  userId?: string,
): Promise<LegalUpdateRow | null> {
  const db = getDb()
  const existing = await getLegalUpdate(id)
  if (!existing) return null

  const updates: Record<string, unknown> = { status, updatedAt: new Date() }
  if (userId && (status === 'reviewed' || status === 'approved')) {
    updates.reviewedBy = userId
    updates.reviewedAt = new Date()
  }

  await db.update(legalUpdates).set(updates).where(eq(legalUpdates.id, id))
  return await getLegalUpdate(id)
}

export async function deleteLegalUpdate(id: string): Promise<boolean> {
  const db = getDb()
  const existing = await getLegalUpdate(id)
  if (!existing) return false
  await db.delete(legalUpdates).where(eq(legalUpdates.id, id))
  return true
}

export async function bulkUpdateStatus(
  ids: string[],
  status: LegalStatus,
  userId?: string,
): Promise<number> {
  const db = getDb()
  const updates: Record<string, unknown> = { status, updatedAt: new Date() }
  if (userId && (status === 'reviewed' || status === 'approved')) {
    updates.reviewedBy = userId
    updates.reviewedAt = new Date()
  }

  const result = await db.update(legalUpdates).set(updates).where(inArray(legalUpdates.id, ids))
  return result.rowsAffected ?? ids.length
}

export async function getLegalStats(): Promise<{
  total: number
  byStatus: Record<string, number>
  byImpact: Record<string, number>
}> {
  const all = await listLegalUpdates()
  const byStatus: Record<string, number> = {}
  const byImpact: Record<string, number> = {}
  for (const u of all) {
    byStatus[u.status] = (byStatus[u.status] ?? 0) + 1
    byImpact[u.impactLevel] = (byImpact[u.impactLevel] ?? 0) + 1
  }
  return { total: all.length, byStatus, byImpact }
}
