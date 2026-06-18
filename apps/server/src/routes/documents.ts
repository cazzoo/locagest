import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as auditService from '../services/audit.ts'
import * as docService from '../services/documents.ts'
import * as ocrService from '../services/ocr.ts'

const documentRoutes = new Hono()

documentRoutes.get('/', requireAuth, async (c) => {
  const entityType = c.req.query('entityType')
  const entityId = c.req.query('entityId')
  const status = c.req.query('status')
  const category = c.req.query('category')
  const list = await docService.listDocuments({ entityType, entityId, status, category })
  return c.json({ ok: true, data: list })
})

documentRoutes.get('/checklist/:tenantId', requireAuth, async (c) => {
  const tenantId = c.req.param('tenantId')
  const checklist = await docService.getRequiredDocumentsChecklist(tenantId)
  return c.json({ ok: true, data: checklist })
})

documentRoutes.get('/search-text', requireAuth, async (c) => {
  const q = c.req.query('q') ?? ''
  if (q.trim().length < 2) {
    return c.json({ ok: true, data: [] })
  }
  const results = await ocrService.searchTextContent(q.trim())
  return c.json({ ok: true, data: results })
})

documentRoutes.get('/:id', requireAuth, async (c) => {
  const id = c.req.param('id')
  const doc = await docService.getDocument(id)
  if (!doc) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Document introuvable' } }, 404)
  }
  return c.json({ ok: true, data: doc })
})

documentRoutes.get('/:id/file', requireAuth, async (c) => {
  const id = c.req.param('id')
  const doc = await docService.getDocument(id)
  if (!doc?.filePath) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Fichier introuvable' } }, 404)
  }

  const filePath = docService.getDocumentFilePath(doc.filePath)
  const { readFileSync } = await import('node:fs')
  return c.body(readFileSync(filePath), 200, {
    'Content-Type': doc.mimeType || 'application/octet-stream',
    'Content-Disposition': `inline; filename="${doc.fileName}"`,
  })
})

documentRoutes.post(
  '/upload',
  requireAuth,
  requireRole('admin', 'manager'),
  async (c, next) => {
    const contentType = c.req.header('content-type') ?? ''
    if (!contentType.includes('multipart/form-data')) {
      return c.json(
        { ok: false, error: { code: 'INVALID_CONTENT_TYPE', message: 'Multipart requis' } },
        400,
      )
    }
    await next()
  },
  async (c) => {
    const body = await c.req.parseBody()
    const file = body.file

    if (!file || !(file instanceof File)) {
      return c.json({ ok: false, error: { code: 'VALIDATION', message: 'Fichier requis' } }, 400)
    }

    const entityType = String(body.entityType)
    const entityId = String(body.entityId)
    const category = String(body.category)
    const label = String(body.label)
    const expiryDate = body.expiryDate ? new Date(String(body.expiryDate)) : null
    const notes = body.notes ? String(body.notes) : undefined

    if (!entityType || !entityId || !category || !label) {
      return c.json(
        { ok: false, error: { code: 'VALIDATION', message: 'Champs requis manquants' } },
        400,
      )
    }

    const arrayBuffer = await file.arrayBuffer()
    const doc = await docService.uploadDocument(
      {
        name: file.name,
        size: file.size,
        type: file.type,
        data: arrayBuffer,
      },
      {
        entityType,
        entityId,
        category,
        label,
        expiryDate,
        notes,
      },
    )

    const user = c.get('user') as { id: string; name: string } | null
    await auditService.logAction({
      action: 'upload',
      entityType: 'document',
      entityId: doc.id,
      actorId: user?.id,
      actorName: user?.name,
      details: `Import du document "${doc.fileName}" (${entityType}/${entityId})`,
    })

    return c.json({ ok: true, data: doc }, 201)
  },
)

documentRoutes.put(
  '/:id',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({
      label: z.string().optional(),
      category: z.string().optional(),
      expiryDate: z.coerce.date().optional().nullable(),
      status: z.enum(['valid', 'expired', 'pending', 'requested']).optional(),
      notes: z.string().optional(),
    }),
  ),
  async (c) => {
    const id = c.req.param('id')
    const input = c.req.valid('json')
    const doc = await docService.updateDocument(id, input)
    if (!doc) {
      return c.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'Document introuvable' } },
        404,
      )
    }
    const user = c.get('user') as { id: string; name: string } | null
    await auditService.logAction({
      action: 'update',
      entityType: 'document',
      entityId: id,
      actorId: user?.id,
      actorName: user?.name,
      details: `Mise à jour du document "${doc.fileName}"`,
    })
    return c.json({ ok: true, data: doc })
  },
)

documentRoutes.post(
  '/request',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({
      entityType: z.enum(['tenant', 'property', 'lease', 'owner']),
      entityId: z.string().min(1),
      category: z.string().min(1),
      label: z.string().min(1, 'Le libellé est requis'),
      notes: z.string().optional(),
    }),
  ),
  async (c) => {
    const input = c.req.valid('json')
    const doc = await docService.requestDocument(input)
    const user = c.get('user') as { id: string; name: string } | null
    await auditService.logAction({
      action: 'request',
      entityType: 'document',
      entityId: doc.id,
      actorId: user?.id,
      actorName: user?.name,
      details: `Demande de document "${input.label}" (${input.entityType}/${input.entityId})`,
    })
    return c.json({ ok: true, data: doc }, 201)
  },
)

documentRoutes.post('/detect-expiring', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const expiring = await docService.detectExpiringDocuments()
  return c.json({ ok: true, data: expiring })
})

documentRoutes.delete('/:id', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const id = c.req.param('id')
  const user = c.get('user') as { id: string; name: string } | null
  await auditService.logAction({
    action: 'delete',
    entityType: 'document',
    entityId: id,
    actorId: user?.id,
    actorName: user?.name,
    details: 'Suppression de document',
  })
  await docService.deleteDocument(id)
  return c.json({ ok: true, data: null })
})

documentRoutes.post('/:id/ocr', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const id = c.req.param('id')
  const result = await ocrService.extractTextFromDocument(id)
  return c.json({ ok: true, data: result })
})

documentRoutes.put(
  '/:id/text',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', z.object({ text: z.string().max(50000) })),
  async (c) => {
    const id = c.req.param('id')
    const { text } = c.req.valid('json')
    await ocrService.updateTextContent(id, text)
    return c.json({ ok: true, data: { updated: true } })
  },
)

export { documentRoutes }
