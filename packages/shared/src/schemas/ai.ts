import { z } from 'zod'

// ─── PROVIDERS & MODELS ────────────────────────────────────────

export const LLM_PROVIDERS = ['openai', 'anthropic', 'mistral'] as const
export const llmProviderSchema = z.enum(LLM_PROVIDERS)
export type LlmProvider = z.infer<typeof llmProviderSchema>

export const PROVIDER_DEFAULT_MODELS: Record<LlmProvider, string> = {
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-haiku-latest',
  mistral: 'mistral-small-latest',
}

export const PROVIDER_LABELS: Record<LlmProvider, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic (Claude)',
  mistral: 'Mistral AI',
}

// ─── CONTEXT TYPES ─────────────────────────────────────────────

export const AI_CONTEXT_TYPES = [
  'general',
  'lease_analysis',
  'legal_question',
  'document_review',
] as const
export const aiContextTypeSchema = z.enum(AI_CONTEXT_TYPES)
export type AiContextType = z.infer<typeof aiContextTypeSchema>

export const AI_CONTEXT_TYPE_LABELS: Record<AiContextType, string> = {
  general: 'Général',
  lease_analysis: 'Analyse de bail',
  legal_question: 'Question juridique',
  document_review: 'Revue de document',
}

// ─── MESSAGE & CONVERSATION SCHEMAS ────────────────────────────

export const aiMessageRoleSchema = z.enum(['user', 'assistant', 'system'])
export type AiMessageRole = z.infer<typeof aiMessageRoleSchema>

export const aiMessageSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  role: aiMessageRoleSchema,
  content: z.string(),
  model: z.string().nullable(),
  tokensUsed: z.number().int().nullable(),
  createdAt: z.date(),
})
export type AiMessage = z.infer<typeof aiMessageSchema>

export const aiConversationSchema = z.object({
  id: z.string(),
  userId: z.string(),
  title: z.string().nullable(),
  contextType: aiContextTypeSchema.nullable(),
  contextEntityType: z.string().nullable(),
  contextEntityId: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})
export type AiConversation = z.infer<typeof aiConversationSchema>

export const aiConversationCreateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  contextType: aiContextTypeSchema.optional(),
  contextEntityType: z.string().max(50).optional(),
  contextEntityId: z.string().max(50).optional(),
})
export type AiConversationCreate = z.infer<typeof aiConversationCreateSchema>

// ─── CHAT REQUEST ──────────────────────────────────────────────

export const aiChatRequestSchema = z.object({
  conversationId: z.string(),
  message: z.string().min(1).max(8000),
})
export type AiChatRequest = z.infer<typeof aiChatRequestSchema>

// ─── USE CASE REQUESTS ─────────────────────────────────────────

export const LETTER_TYPES = [
  'conge_proprietaire',
  'conge_locataire',
  'relance_loyer',
  'mise_en_demeure',
  'augmentation_loyer',
  'quittance',
  'attestation',
  'reponse_demande',
  'autre',
] as const
export const letterTypeSchema = z.enum(LETTER_TYPES)
export type LetterType = z.infer<typeof letterTypeSchema>

export const LETTER_TYPE_LABELS: Record<LetterType, string> = {
  conge_proprietaire: 'Congé du propriétaire',
  conge_locataire: 'Congé du locataire',
  relance_loyer: 'Relance de loyer',
  mise_en_demeure: 'Mise en demeure',
  augmentation_loyer: 'Augmentation de loyer',
  quittance: 'Quittance de loyer',
  attestation: "Attestation d'hébergement / location",
  reponse_demande: 'Réponse à une demande',
  autre: 'Autre',
}

export const letterDraftRequestSchema = z.object({
  letterType: letterTypeSchema,
  leaseId: z.string().optional(),
  tenantId: z.string().optional(),
  propertyId: z.string().optional(),
  details: z.string().min(1).max(4000),
})
export type LetterDraftRequest = z.infer<typeof letterDraftRequestSchema>

// ─── LLM SETTINGS ──────────────────────────────────────────────

export const llmSettingsSchema = z.object({
  provider: llmProviderSchema,
  model: z.string().min(1).max(100),
  apiKey: z.string().min(1).optional(),
  baseUrl: z.string().url().optional().or(z.literal('')),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(1).max(32000).optional(),
})
export type LlmSettings = z.infer<typeof llmSettingsSchema>

export const LLM_SETTINGS_KEYS = {
  provider: 'llm_provider',
  model: 'llm_model',
  apiKey: 'llm_api_key',
  baseUrl: 'llm_base_url',
  temperature: 'llm_temperature',
  maxTokens: 'llm_max_tokens',
} as const
