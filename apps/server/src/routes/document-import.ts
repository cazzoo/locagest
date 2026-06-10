import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.ts'
import * as importService from '../services/document-import.ts'

const documentImportRoutes = new Hono()

documentImportRoutes.get('/', requireAuth, async (c) => {
  const status = c.req.query('status')
  const jobs = await importService.listImportJobs(status ?? undefined)
  return c.json({ ok: true, data: jobs })
})

documentImportRoutes.get('/:id', requireAuth, async (c) => {
  const id = c.req.param('id')
  const job = await importService.getImportJob(id)
  if (!job) {
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: "Job d'import introuvable" } },
      404,
    )
  }
  return c.json({ ok: true, data: job })
})

documentImportRoutes.post(
  '/upload',
  requireAuth,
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

    const arrayBuffer = await file.arrayBuffer()
    const job = await importService.createImportJob({
      name: file.name,
      size: file.size,
      type: file.type,
      data: arrayBuffer,
    })

    return c.json({ ok: true, data: job }, 201)
  },
)

documentImportRoutes.post(
  '/:id/confirm',
  requireAuth,
  zValidator(
    'json',
    z.object({
      entityType: z.enum(['tenant', 'property', 'lease', 'owner']),
      entityId: z.string().min(1),
      category: z.string().min(1),
      label: z.string().min(1, 'Le libellé est requis'),
      expiryDate: z.coerce.date().optional().nullable(),
    }),
  ),
  async (c) => {
    const id = c.req.param('id')
    const input = c.req.valid('json')
    try {
      const result = await importService.confirmImportJob(id, input)
      return c.json({ ok: true, data: result })
    } catch (err) {
      const message = (err as Error).message
      if (message.includes('introuvable')) {
        return c.json({ ok: false, error: { code: 'NOT_FOUND', message } }, 404)
      }
      return c.json({ ok: false, error: { code: 'INVALID_STATE', message } }, 400)
    }
  },
)

documentImportRoutes.post('/:id/retry', requireAuth, async (c) => {
  const id = c.req.param('id')
  try {
    const job = await importService.retryImportJob(id)
    return c.json({ ok: true, data: job })
  } catch (err) {
    const message = (err as Error).message
    if (message.includes('introuvable')) {
      return c.json({ ok: false, error: { code: 'NOT_FOUND', message } }, 404)
    }
    return c.json({ ok: false, error: { code: 'INVALID_STATE', message } }, 400)
  }
})

documentImportRoutes.delete('/:id', requireAuth, async (c) => {
  const id = c.req.param('id')
  await importService.deleteImportJob(id)
  return c.json({ ok: true, data: null })
})

export { documentImportRoutes }
