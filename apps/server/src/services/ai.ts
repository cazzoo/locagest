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
  tenants,
} from '@locagest/db/schema'
import {
  type AiContextType,
  LETTER_TYPE_LABELS,
  type LetterType,
  LLM_SETTINGS_KEYS,
  type LlmProvider,
  PROVIDER_DEFAULT_MODELS,
} from '@locagest/shared'
import { generateText, type LanguageModel, streamText } from 'ai'
import { and, asc, desc, eq } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'
import { getSetting, setSetting } from './settings.ts'

// ─── LLM SETTINGS HELPERS ──────────────────────────────────────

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
    maxTokens: maxTokensStr ? Number.parseInt(maxTokensStr, 10) : 2048,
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

// ─── PROVIDER FACTORY ──────────────────────────────────────────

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

// ─── SYSTEM PROMPTS ────────────────────────────────────────────

const SYSTEM_PROMPT_BASE = `Tu es l'assistant IA de LocaGest, une application de gestion locative française.
Tu aides les propriétaires bailleurs à gérer leurs biens, baux et locataires en France.
Tu réponds toujours en français, de manière claire, professionnelle et concise.
Tu connais le droit français de la location (loi du 6 juillet 1989, loi ALUR, loi ELAN, loi Climat & Résilience).
Tu ne donnes JAMAIS de conseil juridique définitif : tu fournis des informations générales et recommandes de consulter un professionnel pour les cas complexes.`

const SYSTEM_PROMPTS: Record<AiContextType, string> = {
  general: SYSTEM_PROMPT_BASE,
  lease_analysis: `${SYSTEM_PROMPT_BASE}

Spécialisation : Analyse de bail.
Tu examines les baux d'habitation (vide ou meublé), identifies les clauses problématiques ou abusives, vérifies la conformité avec la loi du 6 juillet 1989, et signales les éléments manquants ou les risques pour le bailleur ou le locataire.`,
  legal_question: `${SYSTEM_PROMPT_BASE}

Spécialisation : Questions juridiques.
Tu réponds aux questions sur le droit locatif français : durée des baux, dépôt de garantie, congé, augmentation de loyer, charges récupérables, état des lieux, garantie loyers impayés, etc.
Cite toujours les sources légales (article, loi, date) quand pertinent.`,
  document_review: `${SYSTEM_PROMPT_BASE}

Spécialisation : Revue de documents.
Tu analyses les documents fournis (bail, quittance, état des lieux, attestation, etc.), résumes le contenu, identifies les points clés, dates importantes et obligations.`,
}

// ─── CONTEXT INJECTION ─────────────────────────────────────────

function fmtMoney(cents: number | null | undefined): string {
  if (cents == null) return 'N/A'
  return `${(cents / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €`
}

function fmtDate(date: Date | null | undefined): string {
  if (!date) return 'N/A'
  return date.toLocaleDateString('fr-FR')
}

export async function buildLeaseContext(leaseId: string): Promise<string> {
  const db = getDb()
  const [lease] = await db.select().from(leases).where(eq(leases.id, leaseId)).limit(1)
  if (!lease) return ''

  const [property] = await db
    .select()
    .from(properties)
    .where(eq(properties.id, lease.propertyId))
    .limit(1)
  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, lease.tenantId)).limit(1)

  const propertyLine = property
    ? `${property.name} (${property.type}, ${property.surfaceM2 ?? '?'} m², ${property.rooms ?? '?'} pièces) — ${property.address}, ${property.postalCode} ${property.city}`
    : 'inconnu'

  const tenantLine = tenant ? `${tenant.firstName} ${tenant.lastName} (${tenant.email})` : 'inconnu'

  return `[CONTEXTE BAIL]
- ID: ${lease.id}
- Type: ${lease.type}
- Statut: ${lease.status}
- Bien: ${propertyLine}
- Locataire: ${tenantLine}
- Date de début: ${fmtDate(lease.startDate)}
- Date de fin: ${fmtDate(lease.endDate)}
- Loyer hors charges (mensuel): ${fmtMoney(lease.rentAmount)}
- Provisions sur charges: ${fmtMoney(lease.chargesAmount)}
- Dépôt de garantie: ${fmtMoney(lease.depositAmount)}
- Statut du dépôt: ${lease.depositStatus}
- Jour de paiement: ${lease.paymentDay}
- Indexation: ${lease.indexationType ?? 'aucune'}${lease.lastIndexationDate ? ` (dernière: ${fmtDate(lease.lastIndexationDate)}, taux: ${lease.lastIndexationRate ?? 'N/A'})` : ''}
- Géré par tiers: ${lease.managedByThirdParty ? `Oui (${lease.thirdPartyManagerName ?? '?'})` : 'Non'}
`
}

export async function buildPropertyContext(propertyId: string): Promise<string> {
  const db = getDb()
  const [property] = await db
    .select()
    .from(properties)
    .where(eq(properties.id, propertyId))
    .limit(1)
  if (!property) return ''

  return `[CONTEXTE BIEN]
- ID: ${property.id}
- Nom: ${property.name}
- Type: ${property.type}
- Adresse: ${property.address}${property.addressComplement ? `, ${property.addressComplement}` : ''}, ${property.postalCode} ${property.city}
- Surface: ${property.surfaceM2 ?? '?'} m²
- Pièces: ${property.rooms ?? '?'}${property.bedrooms ? ` (${property.bedrooms} chambres)` : ''}
- Étage: ${property.floor ?? 'N/A'}
- Année de construction: ${property.buildingYear ?? 'N/A'}
- DPE: ${property.dpeClass ?? 'N/A'}${property.dpeDate ? ` (réalisé le ${fmtDate(property.dpeDate)})` : ''}
- Classe gaz à effet de serre: ${property.gasEmissionClass ?? 'N/A'}
- Géré par tiers: ${property.managedByThirdParty ? 'Oui' : 'Non'}
`
}

export async function buildTenantContext(tenantId: string): Promise<string> {
  const db = getDb()
  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1)
  if (!tenant) return ''

  return `[CONTEXTE LOCATAIRE]
- ID: ${tenant.id}
- Nom: ${tenant.firstName} ${tenant.lastName}
- Email: ${tenant.email}
- Téléphone: ${tenant.phone ?? 'N/A'}
- Date de naissance: ${fmtDate(tenant.birthDate)}
- Nationalité: ${tenant.nationality ?? 'N/A'}
- Employeur: ${tenant.employer ?? 'N/A'}
- Revenus annuels: ${fmtMoney(tenant.annualIncome)}
- Garant: ${tenant.guarantorName ?? 'aucun'}${tenant.guarantorEmail ? ` (${tenant.guarantorEmail})` : ''}
`
}

export async function buildDocumentContext(documentId: string): Promise<string> {
  const db = getDb()
  const [doc] = await db.select().from(documents).where(eq(documents.id, documentId)).limit(1)
  if (!doc) return ''

  return `[CONTEXTE DOCUMENT]
- ID: ${doc.id}
- Libellé: ${doc.label}
- Catégorie: ${doc.category}
- Entité liée: ${doc.entityType} (${doc.entityId})
- Nom du fichier: ${doc.fileName}
- Taille: ${doc.fileSize} octets
- Type MIME: ${doc.mimeType}
- Statut: ${doc.status}
- Date d'expiration: ${fmtDate(doc.expiryDate)}
- Notes: ${doc.notes ?? 'N/A'}
`
}

export async function buildContextString(
  contextEntityType: string | null,
  contextEntityId: string | null,
): Promise<string> {
  if (!contextEntityType || !contextEntityId) return ''
  switch (contextEntityType) {
    case 'lease':
      return await buildLeaseContext(contextEntityId)
    case 'property':
      return await buildPropertyContext(contextEntityId)
    case 'tenant':
      return await buildTenantContext(contextEntityId)
    case 'document':
      return await buildDocumentContext(contextEntityId)
    default:
      return ''
  }
}

// ─── CONVERSATION CRUD ─────────────────────────────────────────

export async function createConversation(
  userId: string,
  input: {
    title?: string
    contextType?: AiContextType
    contextEntityType?: string
    contextEntityId?: string
  },
): Promise<typeof aiConversations.$inferSelect> {
  const db = getDb()
  const now = new Date()
  const row = {
    id: generateId(),
    userId,
    title: input.title ?? null,
    contextType: input.contextType ?? 'general',
    contextEntityType: input.contextEntityType ?? null,
    contextEntityId: input.contextEntityId ?? null,
    createdAt: now,
    updatedAt: now,
  }
  await db.insert(aiConversations).values(row)
  return row
}

export async function listConversations(
  userId: string,
): Promise<(typeof aiConversations.$inferSelect)[]> {
  const db = getDb()
  return await db
    .select()
    .from(aiConversations)
    .where(eq(aiConversations.userId, userId))
    .orderBy(desc(aiConversations.updatedAt))
}

export async function getConversation(
  id: string,
  userId: string,
): Promise<typeof aiConversations.$inferSelect | null> {
  const db = getDb()
  const [row] = await db
    .select()
    .from(aiConversations)
    .where(and(eq(aiConversations.id, id), eq(aiConversations.userId, userId)))
    .limit(1)
  return row ?? null
}

export async function listMessages(
  conversationId: string,
): Promise<(typeof aiMessages.$inferSelect)[]> {
  const db = getDb()
  return await db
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
): Promise<typeof aiMessages.$inferSelect> {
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

// ─── CHAT (NON-STREAMING) ──────────────────────────────────────

export interface ChatTurnResult {
  reply: string
  model: string
  tokensUsed: number | null
  assistantMessageId: string
}

export async function runChatTurn(
  conversationId: string,
  userId: string,
  userMessage: string,
): Promise<ChatTurnResult> {
  const conv = await getConversation(conversationId, userId)
  if (!conv) throw new Error('Conversation introuvable')

  const config = await getLlmConfig()
  if (!config)
    throw new Error('LLM non configuré. Configurez le fournisseur IA dans les paramètres.')

  await appendMessage(conversationId, 'user', userMessage)

  const contextStr = await buildContextString(conv.contextEntityType, conv.contextEntityId)
  const systemPrompt = SYSTEM_PROMPTS[conv.contextType ?? 'general']
  const fullSystem = contextStr ? `${systemPrompt}\n\n${contextStr}` : systemPrompt

  const history = await listMessages(conversationId)
  const messages = history.map((m) => ({
    role: m.role as 'user' | 'assistant' | 'system',
    content: m.content,
  }))

  const result = await generateText({
    model: buildModel(config),
    system: fullSystem,
    messages,
    temperature: config.temperature,
  })

  const tokensUsed = result.usage?.totalTokens ?? null
  const saved = await appendMessage(
    conversationId,
    'assistant',
    result.text,
    config.model,
    tokensUsed,
  )

  if (!conv.title) {
    const title = userMessage.slice(0, 80)
    const db = getDb()
    await db.update(aiConversations).set({ title }).where(eq(aiConversations.id, conversationId))
  }

  return {
    reply: result.text,
    model: config.model,
    tokensUsed,
    assistantMessageId: saved.id,
  }
}

// ─── STREAMING CHAT (returns Response) ─────────────────────────

export async function runChatTurnStreaming(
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

  const contextStr = await buildContextString(conv.contextEntityType, conv.contextEntityId)
  const systemPrompt = SYSTEM_PROMPTS[conv.contextType ?? 'general']
  const fullSystem = contextStr ? `${systemPrompt}\n\n${contextStr}` : systemPrompt

  const history = await listMessages(conversationId)
  const messages = history.map((m) => ({
    role: m.role as 'user' | 'assistant' | 'system',
    content: m.content,
  }))

  const result = streamText({
    model: buildModel(config),
    system: fullSystem,
    messages,
    temperature: config.temperature,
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

// ─── USE CASE: LEASE ANALYSIS ──────────────────────────────────

export async function analyzeLease(leaseId: string): Promise<{ analysis: string; model: string }> {
  const config = await getLlmConfig()
  if (!config) throw new Error('LLM non configuré')
  const context = await buildLeaseContext(leaseId)
  if (!context) throw new Error('Bail introuvable')

  const result = await generateText({
    model: buildModel(config),
    system: SYSTEM_PROMPTS.lease_analysis,
    prompt: `${context}

Analyse ce bail et fournis :
1. Un résumé en 3-5 phrases
2. Les points forts et conformes
3. Les points d'attention ou clauses manquantes
4. Les risques juridiques éventuels
5. Les actions recommandées pour le bailleur`,
    temperature: config.temperature,
  })

  return { analysis: result.text, model: config.model }
}

// ─── USE CASE: RENT ESTIMATION ─────────────────────────────────

export async function estimateRent(
  propertyId: string,
): Promise<{ estimation: string; model: string }> {
  const config = await getLlmConfig()
  if (!config) throw new Error('LLM non configuré')
  const context = await buildPropertyContext(propertyId)
  if (!context) throw new Error('Bien introuvable')

  const db = getDb()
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
            `  - ${fmtDate(l.startDate)} → ${fmtDate(l.endDate)} : ${fmtMoney(l.rentAmount)}/mois + ${fmtMoney(l.chargesAmount)} charges (${l.type})`,
        )
        .join('\n')
    : '  Aucun bail précédent'

  const result = await generateText({
    model: buildModel(config),
    system: SYSTEM_PROMPTS.general,
    prompt: `${context}

Historique récent des loyers :
${leaseHistory}

Estime le loyer mensuel hors charges pour ce bien en :
1. Donnant une fourchette basse / médiane / haute en euros
2. Expliquant les facteurs pris en compte (localisation, surface, état)
3. Mentionnant l'encadrement des loyers si applicable (zone tendue, plafond légal)
4. Recommandant des ajustements pour optimiser la rentabilité tout en restant conforme

Note : tes estimations sont indicatives et basées sur la logique générale du marché locatif français.`,
    temperature: config.temperature,
  })

  return { estimation: result.text, model: config.model }
}

// ─── USE CASE: DOCUMENT REVIEW ─────────────────────────────────

export async function reviewDocument(
  documentId: string,
): Promise<{ review: string; model: string }> {
  const config = await getLlmConfig()
  if (!config) throw new Error('LLM non configuré')
  const context = await buildDocumentContext(documentId)
  if (!context) throw new Error('Document introuvable')

  const result = await generateText({
    model: buildModel(config),
    system: SYSTEM_PROMPTS.document_review,
    prompt: `${context}

Analyse ce document (basé sur ses métadonnées) et fournis :
1. Type et finalité probable du document
2. Points clés à vérifier
3. Échéances importantes éventuelles
4. Actions recommandées
5. Risques de non-conformité éventuels

Note : tu travailles à partir des métadonnées car le contenu binaire n'est pas analysé.`,
    temperature: config.temperature,
  })

  return { review: result.text, model: config.model }
}

// ─── USE CASE: LETTER DRAFTING ─────────────────────────────────

const LETTER_GUIDANCE: Record<LetterType, string> = {
  conge_proprietaire: `Lettre recommandée AR. Délai légal : 6 mois avant échéance (vide), 3 mois (meublé). Motifs autorisés uniquement : reprise, vente, motif légitime et sérieux.`,
  conge_locataire: `Lettre recommandée AR ou remise en main propre. Délai : 3 mois (réduit à 1 mois en zone tendue, mutation, perte d'emploi, etc.).`,
  relance_loyer: `Ton ferme mais courtois. Rappeler le montant dû, l'échéance et inviter à régulariser sous 8 jours. Mentionner les pénalités contractuelles éventuelles.`,
  mise_en_demeure: `Lettre recommandée AR. Citer les articles 7 a) et b) de la loi du 6 juillet 1989. Délai impératif (typiquement 15 jours). Mentionner les conséquences (commandement de payer, résiliation).`,
  augmentation_loyer: `Justifier par l'indice IRL (Insee). Notifier en respectant la date anniversaire du bail. Inclure le calcul détaillé.`,
  quittance: `Document attestant le paiement du loyer du mois. Mentionner les sommes versées, la période concernée, la date de paiement et la mention de quittance pour solde de tout compte sur la période.`,
  attestation: `Document officiel sur papier libre attestant un fait précis (hébergement, location). Inclure date, lieu, signature.`,
  reponse_demande: `Réponse claire et structurée à la demande du locataire ou tiers. Citer les références légales si nécessaire.`,
  autre: `Lettre formelle, structurée, en français soutenu.`,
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
  if (input.leaseId) contexts.push(await buildLeaseContext(input.leaseId))
  if (input.tenantId) contexts.push(await buildTenantContext(input.tenantId))
  if (input.propertyId) contexts.push(await buildPropertyContext(input.propertyId))
  const contextStr = contexts.filter(Boolean).join('\n\n')

  const result = await generateText({
    model: buildModel(config),
    system: SYSTEM_PROMPTS.general,
    prompt: `${contextStr ? `${contextStr}\n\n` : ''}Rédige une lettre du type : ${LETTER_TYPE_LABELS[input.letterType]}

Consignes spécifiques :
${LETTER_GUIDANCE[input.letterType]}

Détails fournis par le bailleur :
${input.details}

Rédige la lettre complète en français, avec :
- En-tête (expéditeur, destinataire, lieu, date)
- Objet
- Corps structuré et conforme aux exigences légales
- Formule de politesse
- Signature

Mets les éléments à compléter par le bailleur entre [crochets] (ex : [Nom du bailleur], [Adresse]).`,
    temperature: config.temperature,
  })

  return { letter: result.text, model: config.model }
}

// ─── HEALTH / CONFIG TEST ──────────────────────────────────────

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
