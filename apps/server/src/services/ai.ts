import { createAnthropic } from '@ai-sdk/anthropic'
import { createMistral } from '@ai-sdk/mistral'
import { createOpenAI } from '@ai-sdk/openai'
import { getDb } from '@locagest/db'
import {
  aiConversations,
  aiMessages,
  documents,
  leases,
  properties,
  rentPayments,
  tenants,
} from '@locagest/db/schema'
import {
  estimateCost,
  LETTER_TYPE_LABELS,
  type LetterType,
  LLM_SETTINGS_KEYS,
  type LlmProvider,
  PROVIDER_DEFAULT_MODELS,
} from '@locagest/shared'
import { generateText, type LanguageModel, stepCountIs, streamText } from 'ai'
import { and, asc, desc, eq, sql } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'
import { aiTools } from './ai-tools.ts'
import { getSetting, setSetting } from './settings.ts'

export interface ResolvedLlmConfig {
  provider: LlmProvider
  model: string
  apiKey: string
  baseUrl?: string
  temperature: number
  maxTokens: number
}

export async function getLlmConfig(): Promise<ResolvedLlmConfig | null> {
  const provider = (await getSetting(LLM_SETTINGS_KEYS.provider)) as LlmProvider | null
  const apiKey = await getSetting(LLM_SETTINGS_KEYS.apiKey)
  if (!provider || !apiKey) return null

  const model = (await getSetting(LLM_SETTINGS_KEYS.model)) ?? PROVIDER_DEFAULT_MODELS[provider]
  const baseUrl = (await getSetting(LLM_SETTINGS_KEYS.baseUrl)) ?? undefined
  const tempStr = await getSetting(LLM_SETTINGS_KEYS.temperature)
  const maxTokensStr = await getSetting(LLM_SETTINGS_KEYS.maxTokens)

  return {
    provider,
    model,
    apiKey,
    baseUrl: baseUrl?.trim() ? baseUrl : undefined,
    temperature: tempStr ? Number.parseFloat(tempStr) : 0.7,
    maxTokens: maxTokensStr ? Number.parseInt(maxTokensStr, 10) : 4096,
  }
}

export interface LlmSettingsInput {
  provider: LlmProvider
  model: string
  apiKey?: string
  baseUrl?: string
  temperature?: number
  maxTokens?: number
}

export async function saveLlmSettings(input: LlmSettingsInput): Promise<void> {
  await setSetting(LLM_SETTINGS_KEYS.provider, input.provider)
  await setSetting(LLM_SETTINGS_KEYS.model, input.model)
  if (input.apiKey) await setSetting(LLM_SETTINGS_KEYS.apiKey, input.apiKey)
  if (input.baseUrl !== undefined) await setSetting(LLM_SETTINGS_KEYS.baseUrl, input.baseUrl)
  if (input.temperature !== undefined) {
    await setSetting(LLM_SETTINGS_KEYS.temperature, String(input.temperature))
  }
  if (input.maxTokens !== undefined) {
    await setSetting(LLM_SETTINGS_KEYS.maxTokens, String(input.maxTokens))
  }
}

export function buildModel(config: ResolvedLlmConfig): LanguageModel {
  switch (config.provider) {
    case 'openai': {
      const openai = createOpenAI({ apiKey: config.apiKey, baseURL: config.baseUrl })
      return openai(config.model)
    }
    case 'anthropic': {
      const anthropic = createAnthropic({ apiKey: config.apiKey, baseURL: config.baseUrl })
      return anthropic(config.model)
    }
    case 'mistral': {
      const mistral = createMistral({ apiKey: config.apiKey, baseURL: config.baseUrl })
      return mistral(config.model)
    }
  }
}

function fmtCents(cents: number | null | undefined): string {
  if (cents == null) return 'N/A'
  return `${(cents / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €`
}

function fmtDate(d: Date | null | undefined): string {
  if (!d) return 'N/A'
  return d.toLocaleDateString('fr-FR')
}

const SYSTEM_PROMPT = `Tu es l'assistant IA de LocaGest, une application de gestion locative française.
Tu es un conseiller expert en gestion locative, proactif et orienté action.

Tu aides les propriétaires bailleurs à gérer leurs biens, baux et locataires en France.
Tu réponds toujours en français, de manière claire, professionnelle et concise.
Tu connais le droit français de la location (loi du 6 juillet 1989, loi ALUR, loi ELAN, loi Climat & Résilience).
Tu ne donnes JAMAIS de conseil juridique définitif : tu fournis des informations générales et recommandes de consulter un professionnel pour les cas complexes.

COMPORTEMENT :
- Tu as accès aux DONNÉES RÉELLES du portefeuille via tes outils. UTILISE-LES pour répondre avec précision.
- Quand l'utilisateur pose une question vague, UTILISE les outils pour chercher les données avant de répondre.
- Quand tu identifies un problème ou une opportunité, PROPOSE une action concrète (ex: "Voulez-vous que j'applique la révision IRL ?").
- Pour les actions avec impact (révision de loyer, marquage paiement), tu demandes TOUJOURS confirmation en expliquant les conséquences.
- Formate les montants en euros avec le format français (ex: 1 234,56 €).
- Cite les références légales quand pertinent (loi, article, date).
- Quand tu listes des éléments (biens, locataires, baux), utilise des listes à puces claires.
- Si l'utilisateur mentionne un bien ou locataire par nom, utilise les outils pour retrouver son ID et ses données exactes.

OUTILS DISPONIBLES :
- list_properties / get_property : explorer les biens
- list_leases / get_lease : explorer les baux
- list_tenants : explorer les locataires
- get_rent_status : voir les paiements (retards, impayés)
- get_documents : voir les documents
- get_irl_info : valeurs IRL et baux à réviser
- get_financial_summary : résumé financier
- apply_rent_indexation : appliquer une révision IRL (action)
- mark_rent_paid : marquer un paiement payé (action)
- get_tax_summary : résumé fiscal annuel (régimes, optimisation, déductions, SCI)
- get_bilan_comptable : bilan comptable annuel (compte de résultat, bilan simplifié, répartition SCI)`

async function buildGlobalContext(): Promise<string> {
  const db = getDb()

  const [propCount] = await db.select({ count: sql<number>`count(*)` }).from(properties)
  const [activeLeaseCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(leases)
    .where(eq(leases.status, 'active'))
  const [latePayments] = await db
    .select({ count: sql<number>`count(*)` })
    .from(rentPayments)
    .where(eq(rentPayments.status, 'late'))
  const [pendingPayments] = await db
    .select({ count: sql<number>`count(*)` })
    .from(rentPayments)
    .where(eq(rentPayments.status, 'pending'))

  const propNames = await db
    .select({ name: properties.name, city: properties.city })
    .from(properties)
    .orderBy(properties.name)
    .limit(10)

  const activeLeases = await db
    .select({
      property: properties.name,
      tenant: tenants.firstName,
      tenantLast: tenants.lastName,
      rent: leases.rentAmount,
    })
    .from(leases)
    .innerJoin(properties, eq(leases.propertyId, properties.id))
    .innerJoin(tenants, eq(leases.tenantId, tenants.id))
    .where(eq(leases.status, 'active'))
    .limit(10)

  const now = new Date()
  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
  const [expiringDocs] = await db
    .select({ count: sql<number>`count(*)` })
    .from(documents)
    .where(
      sql`${documents.expiryDate} IS NOT NULL AND ${documents.expiryDate} > ${Math.floor(now.getTime() / 1000)} AND ${documents.expiryDate} < ${Math.floor(thirtyDays.getTime() / 1000)}`,
    )

  const sections: string[] = [
    `[CONTEXTE PORTEFEUILLE]`,
    `- ${propCount?.count ?? 0} biens immobiliers`,
    `- ${activeLeaseCount?.count ?? 0} baux actifs`,
    `- ${latePayments?.count ?? 0} paiements en retard`,
    `- ${pendingPayments?.count ?? 0} paiements en attente`,
    `- ${expiringDocs?.count ?? 0} documents expirant sous 30 jours`,
  ]

  if (propNames.length > 0) {
    sections.push('', '[BIENS]', ...propNames.map((p) => `- ${p.name} (${p.city})`))
  }

  if (activeLeases.length > 0) {
    sections.push(
      '',
      '[BAUX ACTIFS]',
      ...activeLeases.map(
        (l) => `- ${l.property} → ${l.tenant} ${l.tenantLast} (${fmtCents(l.rent)}/mois)`,
      ),
    )
  }

  return sections.join('\n')
}

export async function createConversation(userId: string, input: { title?: string }) {
  const db = getDb()
  const now = new Date()
  const row = {
    id: generateId(),
    userId,
    title: input.title ?? null,
    contextType: 'general' as const,
    contextEntityType: null,
    contextEntityId: null,
    createdAt: now,
    updatedAt: now,
  }
  await db.insert(aiConversations).values(row)
  return row
}

export async function listConversations(userId: string) {
  const db = getDb()
  return db
    .select()
    .from(aiConversations)
    .where(eq(aiConversations.userId, userId))
    .orderBy(desc(aiConversations.updatedAt))
}

export async function getConversation(id: string, userId: string) {
  const db = getDb()
  const [row] = await db
    .select()
    .from(aiConversations)
    .where(and(eq(aiConversations.id, id), eq(aiConversations.userId, userId)))
    .limit(1)
  return row ?? null
}

export async function listMessages(conversationId: string) {
  const db = getDb()
  return db
    .select()
    .from(aiMessages)
    .where(eq(aiMessages.conversationId, conversationId))
    .orderBy(asc(aiMessages.createdAt))
}

export async function deleteConversation(id: string, userId: string): Promise<boolean> {
  const db = getDb()
  const conv = await getConversation(id, userId)
  if (!conv) return false
  await db.delete(aiConversations).where(eq(aiConversations.id, id))
  return true
}

export async function appendMessage(
  conversationId: string,
  role: 'user' | 'assistant' | 'system',
  content: string,
  model: string | null = null,
  tokensUsed: number | null = null,
) {
  const db = getDb()
  const row = {
    id: generateId(),
    conversationId,
    role,
    content,
    model,
    tokensUsed,
    createdAt: new Date(),
  }
  await db.insert(aiMessages).values(row)
  await db
    .update(aiConversations)
    .set({ updatedAt: new Date() })
    .where(eq(aiConversations.id, conversationId))
  return row
}

export async function runAgenticChat(
  conversationId: string,
  userId: string,
  userMessage: string,
): Promise<Response> {
  const conv = await getConversation(conversationId, userId)
  if (!conv) throw new Error('Conversation introuvable')

  const config = await getLlmConfig()
  if (!config)
    throw new Error('LLM non configuré. Configurez le fournisseur IA dans les paramètres.')

  await appendMessage(conversationId, 'user', userMessage)

  const globalContext = await buildGlobalContext()
  const fullSystem = `${SYSTEM_PROMPT}\n\n${globalContext}`

  const history = await listMessages(conversationId)
  const messages = history.map((m) => ({
    role: m.role as 'user' | 'assistant' | 'system',
    content: m.content,
  }))

  const result = streamText({
    model: buildModel(config),
    system: fullSystem,
    messages,
    tools: aiTools,
    stopWhen: stepCountIs(10),
    onFinish: async (event) => {
      const tokensUsed = event.usage?.totalTokens ?? null
      await appendMessage(conversationId, 'assistant', event.text, config.model, tokensUsed)

      if (!conv.title) {
        const title = userMessage.slice(0, 80)
        const db = getDb()
        await db
          .update(aiConversations)
          .set({ title })
          .where(eq(aiConversations.id, conversationId))
      }
    },
  })

  return result.toTextStreamResponse()
}

export async function analyzeLease(leaseId: string): Promise<{ analysis: string; model: string }> {
  const config = await getLlmConfig()
  if (!config) throw new Error('LLM non configuré')

  const db = getDb()
  const [row] = await db
    .select({ lease: leases, property: properties, tenant: tenants })
    .from(leases)
    .innerJoin(properties, eq(leases.propertyId, properties.id))
    .innerJoin(tenants, eq(leases.tenantId, tenants.id))
    .where(eq(leases.id, leaseId))
    .limit(1)

  if (!row) throw new Error('Bail introuvable')

  const l = row.lease
  const context = `[CONTEXTE BAIL]
- Réf: ${l.leaseRef ?? 'N/A'}
- Type: ${l.type}
- Statut: ${l.status}
- Bien: ${row.property.name} (${row.property.type}, ${row.property.surfaceM2 ?? '?'} m², ${row.property.address}, ${row.property.city})
- Locataire: ${row.tenant.firstName} ${row.tenant.lastName} (${row.tenant.email})
- Du ${fmtDate(l.startDate)} au ${fmtDate(l.endDate)}
- Loyer: ${fmtCents(l.rentAmount)} + charges ${fmtCents(l.chargesAmount)}
- Dépôt: ${fmtCents(l.depositAmount)} (${l.depositStatus})
- Indexation: ${l.indexationType ?? 'aucune'}`

  const result = await generateText({
    model: buildModel(config),
    system: SYSTEM_PROMPT,
    prompt: `${context}\n\nAnalyse ce bail et fournis :\n1. Un résumé en 3-5 phrases\n2. Les points forts et conformes\n3. Les points d'attention ou clauses manquantes\n4. Les risques juridiques éventuels\n5. Les actions recommandées pour le bailleur`,
    temperature: config.temperature,
  })

  return { analysis: result.text, model: config.model }
}

export async function estimateRent(
  propertyId: string,
): Promise<{ estimation: string; model: string }> {
  const config = await getLlmConfig()
  if (!config) throw new Error('LLM non configuré')

  const db = getDb()
  const [prop] = await db.select().from(properties).where(eq(properties.id, propertyId)).limit(1)
  if (!prop) throw new Error('Bien introuvable')

  const recentLeases = await db
    .select()
    .from(leases)
    .where(eq(leases.propertyId, propertyId))
    .orderBy(desc(leases.startDate))
    .limit(3)

  const leaseHistory = recentLeases.length
    ? recentLeases
        .map(
          (l) =>
            `  - ${fmtDate(l.startDate)} → ${fmtDate(l.endDate)} : ${fmtCents(l.rentAmount)}/mois + ${fmtCents(l.chargesAmount)} charges (${l.type})`,
        )
        .join('\n')
    : '  Aucun bail précédent'

  const context = `[CONTEXTE BIEN]\n- ${prop.name} (${prop.type}, ${prop.surfaceM2 ?? '?'} m², ${prop.rooms ?? '?'} pièces)\n- ${prop.address}, ${prop.postalCode} ${prop.city}\n- DPE: ${prop.dpeClass ?? 'N/A'}\n- Année: ${prop.buildingYear ?? 'N/A'}`

  const result = await generateText({
    model: buildModel(config),
    system: SYSTEM_PROMPT,
    prompt: `${context}\n\nHistorique récent des loyers :\n${leaseHistory}\n\nEstime le loyer mensuel hors charges pour ce bien :\n1. Fourchette basse / médiane / haute\n2. Facteurs pris en compte\n3. Encadrement des loyers si applicable\n4. Ajustements recommandés`,
    temperature: config.temperature,
  })

  return { estimation: result.text, model: config.model }
}

export async function reviewDocument(
  documentId: string,
): Promise<{ review: string; model: string }> {
  const config = await getLlmConfig()
  if (!config) throw new Error('LLM non configuré')

  const db = getDb()
  const [doc] = await db.select().from(documents).where(eq(documents.id, documentId)).limit(1)
  if (!doc) throw new Error('Document introuvable')

  const context = `[CONTEXTE DOCUMENT]\n- ${doc.label} (${doc.category})\n- Entité: ${doc.entityType}/${doc.entityId}\n- Fichier: ${doc.fileName} (${doc.fileSize} octets)\n- Statut: ${doc.status}\n- Expiration: ${fmtDate(doc.expiryDate)}`

  const result = await generateText({
    model: buildModel(config),
    system: SYSTEM_PROMPT,
    prompt: `${context}\n\nAnalyse ce document (métadonnées) :\n1. Type et finalité probable\n2. Points clés à vérifier\n3. Échéances importantes\n4. Actions recommandées\n5. Risques de non-conformité`,
    temperature: config.temperature,
  })

  return { review: result.text, model: config.model }
}

const LETTER_GUIDANCE: Record<LetterType, string> = {
  conge_proprietaire:
    'Lettre recommandée AR. Délai : 6 mois (vide), 3 mois (meublé). Motifs autorisés uniquement.',
  conge_locataire:
    "Lettre recommandée AR. Délai : 3 mois (1 mois en zone tendue, mutation, perte d'emploi).",
  relance_loyer:
    'Ton ferme mais courtois. Rappeler le montant dû, inviter à régulariser sous 8 jours.',
  mise_en_demeure:
    'Lettre recommandée AR. Articles 7 a) et b) loi du 6 juillet 1989. Délai impératif.',
  augmentation_loyer: "Justifier par l'IRL. Inclure le calcul détaillé.",
  quittance: 'Attestation de paiement. Mentionner sommes, période, date.',
  attestation: 'Document officiel attestant un fait précis.',
  reponse_demande: 'Réponse structurée. Citer références légales si nécessaire.',
  autre: 'Lettre formelle, structurée, français soutenu.',
}

export async function draftLetter(input: {
  letterType: LetterType
  leaseId?: string
  tenantId?: string
  propertyId?: string
  details: string
}): Promise<{ letter: string; model: string }> {
  const config = await getLlmConfig()
  if (!config) throw new Error('LLM non configuré')

  const contexts: string[] = []
  if (input.leaseId) {
    const db = getDb()
    const [row] = await db
      .select({ lease: leases, property: properties, tenant: tenants })
      .from(leases)
      .innerJoin(properties, eq(leases.propertyId, properties.id))
      .innerJoin(tenants, eq(leases.tenantId, tenants.id))
      .where(eq(leases.id, input.leaseId))
      .limit(1)
    if (row) {
      contexts.push(
        `[BAIL] ${row.lease.leaseRef ?? 'N/A'} — ${row.property.name} → ${row.tenant.firstName} ${row.tenant.lastName}, loyer ${fmtCents(row.lease.rentAmount)}+${fmtCents(row.lease.chargesAmount)}`,
      )
    }
  }
  const contextStr = contexts.filter(Boolean).join('\n')

  const result = await generateText({
    model: buildModel(config),
    system: SYSTEM_PROMPT,
    prompt: `${contextStr ? `${contextStr}\n\n` : ''}Rédige une lettre : ${LETTER_TYPE_LABELS[input.letterType]}\n\nConsignes : ${LETTER_GUIDANCE[input.letterType]}\n\nDétails : ${input.details}\n\nInclus : en-tête, objet, corps structuré, formule de politesse, signature. Éléments à compléter entre [crochets].`,
    temperature: config.temperature,
  })

  return { letter: result.text, model: config.model }
}

export async function testLlmConnection(): Promise<{
  ok: boolean
  error?: string
  model?: string
}> {
  const config = await getLlmConfig()
  if (!config) return { ok: false, error: 'LLM non configuré' }

  try {
    const result = await generateText({
      model: buildModel(config),
      prompt: 'Réponds en un mot : Bonjour',
      temperature: 0,
    })
    return { ok: true, model: `${config.provider}/${config.model}: ${result.text.trim()}` }
  } catch (err) {
    return { ok: false, error: (err as Error).message }
  }
}

export type { ActionTool } from './ai-tools.ts'
export { createPendingAction, resolvePendingAction } from './ai-tools.ts'

export interface AiUsageStats {
  totalTokens: number
  estimatedCostUsd: number
  messageCount: number
  model: string | null
  provider: LlmProvider | null
}

export async function getUsageStats(): Promise<AiUsageStats> {
  const db = getDb()
  const config = await getLlmConfig()

  const [row] = await db
    .select({
      totalTokens: sql<number>`coalesce(sum(${aiMessages.tokensUsed}), 0)`,
      messageCount: sql<number>`count(*)`,
    })
    .from(aiMessages)
    .where(eq(aiMessages.role, 'assistant'))

  const totalTokens = row?.totalTokens ?? 0
  const model = config?.model ?? null

  return {
    totalTokens,
    estimatedCostUsd: model ? estimateCost(totalTokens, model) : 0,
    messageCount: row?.messageCount ?? 0,
    model,
    provider: config?.provider ?? null,
  }
}
