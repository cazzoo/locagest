import { zValidator } from '@hono/zod-validator'
import {
  aiActionConfirmSchema,
  aiChatRequestSchema,
  aiConversationCreateSchema,
  LLM_PROVIDERS,
  letterDraftRequestSchema,
  llmSettingsSchema,
} from '@locagest/shared'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as aiService from '../services/ai.ts'

type AuthEnv = {
  Variables: {
    user: { id: string; email: string; name: string; role: string } | null
  }
}

const aiRoutes = new Hono<AuthEnv>()

aiRoutes.get('/settings', requireAuth, requireRole('admin'), async (c) => {
  const config = await aiService.getLlmConfig()
  return c.json({
    ok: true,
    data: config
      ? {
          provider: config.provider,
          model: config.model,
          apiKeyMasked: '••••••••',
          baseUrl: config.baseUrl ?? null,
          temperature: config.temperature,
          maxTokens: config.maxTokens,
        }
      : null,
  })
})

aiRoutes.put(
  '/settings',
  requireAuth,
  requireRole('admin'),
  zValidator('json', llmSettingsSchema),
  async (c) => {
    const input = c.req.valid('json')
    await aiService.saveLlmSettings({
      provider: input.provider,
      model: input.model,
      apiKey: input.apiKey,
      baseUrl: input.baseUrl,
      temperature: input.temperature,
      maxTokens: input.maxTokens,
    })
    return c.json({ ok: true, data: { saved: true } })
  },
)

aiRoutes.post('/test', requireAuth, requireRole('admin'), async (c) => {
  const result = await aiService.testLlmConnection()
  return c.json({ ok: result.ok, data: result })
})

aiRoutes.get('/providers', requireAuth, async (c) => {
  return c.json({ ok: true, data: { providers: LLM_PROVIDERS } })
})

aiRoutes.get('/usage', requireAuth, async (c) => {
  const stats = await aiService.getUsageStats()
  return c.json({ ok: true, data: stats })
})

aiRoutes.post(
  '/conversations',
  requireAuth,
  zValidator('json', aiConversationCreateSchema),
  async (c) => {
    const user = c.get('user')
    if (!user) return c.json({ ok: false, error: { code: 'UNAUTHORIZED' } }, 401)
    const input = c.req.valid('json')
    const conv = await aiService.createConversation(user.id, input)
    return c.json({ ok: true, data: conv }, 201)
  },
)

aiRoutes.get('/conversations', requireAuth, async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ ok: false, error: { code: 'UNAUTHORIZED' } }, 401)
  const list = await aiService.listConversations(user.id)
  return c.json({ ok: true, data: list })
})

aiRoutes.get('/conversations/:id', requireAuth, async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ ok: false, error: { code: 'UNAUTHORIZED' } }, 401)
  const id = c.req.param('id')
  const conv = await aiService.getConversation(id, user.id)
  if (!conv) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'Conversation introuvable' } },
      404,
    )
  }
  const messages = await aiService.listMessages(id)
  return c.json({ ok: true, data: { conversation: conv, messages } })
})

aiRoutes.delete('/conversations/:id', requireAuth, async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ ok: false, error: { code: 'UNAUTHORIZED' } }, 401)
  const id = c.req.param('id')
  const ok = await aiService.deleteConversation(id, user.id)
  if (!ok) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'Conversation introuvable' } },
      404,
    )
  }
  return c.json({ ok: true, data: { deleted: true } })
})

aiRoutes.post('/chat/stream', requireAuth, zValidator('json', aiChatRequestSchema), async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ ok: false, error: { code: 'UNAUTHORIZED' } }, 401)
  const { conversationId, message } = c.req.valid('json')
  try {
    return await aiService.runAgenticChat(conversationId, user.id, message)
  } catch (err) {
    return c.json({ ok: false, error: { code: 'AI_ERROR', message: (err as Error).message } }, 400)
  }
})

aiRoutes.post('/chat/action', requireAuth, zValidator('json', aiActionConfirmSchema), async (c) => {
  const user = c.get('user')
  if (!user) return c.json({ ok: false, error: { code: 'UNAUTHORIZED' } }, 401)
  const { actionId, approved } = c.req.valid('json')
  try {
    const result = await aiService.resolvePendingAction(actionId, approved)
    if (!result) {
      return c.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'Action introuvable ou déjà résolue' } },
        404,
      )
    }
    return c.json({ ok: true, data: result })
  } catch (err) {
    return c.json({ ok: false, error: { code: 'AI_ERROR', message: (err as Error).message } }, 400)
  }
})

aiRoutes.post(
  '/analyze-lease/:leaseId',
  requireAuth,
  zValidator('param', z.object({ leaseId: z.string() })),
  async (c) => {
    const { leaseId } = c.req.valid('param')
    try {
      const result = await aiService.analyzeLease(leaseId)
      return c.json({ ok: true, data: result })
    } catch (err) {
      return c.json(
        { ok: false, error: { code: 'AI_ERROR', message: (err as Error).message } },
        400,
      )
    }
  },
)

aiRoutes.post(
  '/estimate-rent/:propertyId',
  requireAuth,
  zValidator('param', z.object({ propertyId: z.string() })),
  async (c) => {
    const { propertyId } = c.req.valid('param')
    try {
      const result = await aiService.estimateRent(propertyId)
      return c.json({ ok: true, data: result })
    } catch (err) {
      return c.json(
        { ok: false, error: { code: 'AI_ERROR', message: (err as Error).message } },
        400,
      )
    }
  },
)

aiRoutes.post(
  '/review-document/:documentId',
  requireAuth,
  zValidator('param', z.object({ documentId: z.string() })),
  async (c) => {
    const { documentId } = c.req.valid('param')
    try {
      const result = await aiService.reviewDocument(documentId)
      return c.json({ ok: true, data: result })
    } catch (err) {
      return c.json(
        { ok: false, error: { code: 'AI_ERROR', message: (err as Error).message } },
        400,
      )
    }
  },
)

aiRoutes.post(
  '/draft-letter',
  requireAuth,
  zValidator('json', letterDraftRequestSchema),
  async (c) => {
    const input = c.req.valid('json')
    try {
      const result = await aiService.draftLetter(input)
      return c.json({ ok: true, data: result })
    } catch (err) {
      return c.json(
        { ok: false, error: { code: 'AI_ERROR', message: (err as Error).message } },
        400,
      )
    }
  },
)

export { aiRoutes }
