import { zValidator } from '@hono/zod-validator'
import { leaseCreateSchema, leaseUpdateSchema } from '@locagest/shared'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as auditService from '../services/audit.ts'
import * as leaseContractService from '../services/lease-contract.ts'
import * as leaseService from '../services/leases.ts'
import { generateLeaseContractPdf } from '../services/pdf-generator.ts'
import { checkLeaseCompliance, checkRentCompliance } from '../services/rent-control.ts'

function actorFromContext(c: {
  get: (key: string) => unknown
}): { id: string; name: string } | null {
  return c.get('user') as { id: string; name: string } | null
}

const leaseActionSchema = z.object({
  reason: z.string().min(1, 'La raison est requise'),
  terminationDate: z.coerce.date({ required_error: 'La date de résiliation est requise' }),
})

const leaseRenewSchema = z.object({
  newStartDate: z.coerce.date({ required_error: 'La date de début est requise' }),
  newEndDate: z.coerce.date().optional().nullable(),
  newRentAmount: z.number().int().min(0).optional(),
})

const leaseRoutes = new Hono()

leaseRoutes.get('/', requireAuth, async (c) => {
  const propertyId = c.req.query('propertyId')
  const tenantId = c.req.query('tenantId')
  const status = c.req.query('status')
  const list = await leaseService.listLeases({ propertyId, tenantId, status })
  return c.json({ ok: true, data: list })
})

leaseRoutes.get('/:id', requireAuth, async (c) => {
  const id = c.req.param('id')
  const lease = await leaseService.getLease(id)
  if (!lease) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Bail introuvable' } }, 404)
  }
  return c.json({ ok: true, data: lease })
})

leaseRoutes.post(
  '/',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', leaseCreateSchema),
  async (c) => {
    const input = c.req.valid('json')
    const lease = await leaseService.createLease(input)
    const user = actorFromContext(c)
    await auditService.logAction({
      action: 'create',
      entityType: 'lease',
      entityId: lease.id,
      actorId: user?.id,
      actorName: user?.name,
      details: `Création du bail ${lease.leaseRef ?? lease.id}`,
    })
    return c.json({ ok: true, data: lease }, 201)
  },
)

leaseRoutes.put(
  '/:id',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', leaseUpdateSchema),
  async (c) => {
    const id = c.req.param('id')
    const input = c.req.valid('json')
    const lease = await leaseService.updateLease(id, input)
    if (!lease) {
      return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Bail introuvable' } }, 404)
    }
    const user = actorFromContext(c)
    await auditService.logAction({
      action: 'update',
      entityType: 'lease',
      entityId: id,
      actorId: user?.id,
      actorName: user?.name,
      details: `Mise à jour du bail ${lease.leaseRef ?? id}`,
    })
    return c.json({ ok: true, data: lease })
  },
)

leaseRoutes.post('/:id/activate', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const id = c.req.param('id')
  try {
    const lease = await leaseService.activateLease(id)
    if (!lease) {
      return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Bail introuvable' } }, 404)
    }
    const user = actorFromContext(c)
    await auditService.logAction({
      action: 'activate',
      entityType: 'lease',
      entityId: id,
      actorId: user?.id,
      actorName: user?.name,
      details: `Activation du bail ${lease.leaseRef ?? id}`,
    })
    return c.json({ ok: true, data: lease })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur lors de l'activation"
    return c.json({ ok: false, error: { code: 'INVALID_TRANSITION', message } }, 400)
  }
})

leaseRoutes.post(
  '/:id/terminate',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', leaseActionSchema),
  async (c) => {
    const id = c.req.param('id')
    const { reason, terminationDate } = c.req.valid('json')
    try {
      const lease = await leaseService.terminateLease(id, reason, terminationDate)
      if (!lease) {
        return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Bail introuvable' } }, 404)
      }
      const user = actorFromContext(c)
      await auditService.logAction({
        action: 'terminate',
        entityType: 'lease',
        entityId: id,
        actorId: user?.id,
        actorName: user?.name,
        details: `Résiliation du bail ${lease.leaseRef ?? id} : ${reason}`,
      })
      return c.json({ ok: true, data: lease })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur lors de la résiliation'
      return c.json({ ok: false, error: { code: 'INVALID_TRANSITION', message } }, 400)
    }
  },
)

leaseRoutes.post(
  '/:id/renew',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator('json', leaseRenewSchema),
  async (c) => {
    const id = c.req.param('id')
    const { newStartDate, newEndDate, newRentAmount } = c.req.valid('json')
    try {
      const lease = await leaseService.renewLease(
        id,
        newStartDate,
        newEndDate ?? undefined,
        newRentAmount,
      )
      if (!lease) {
        return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Bail introuvable' } }, 404)
      }
      const user = actorFromContext(c)
      await auditService.logAction({
        action: 'renew',
        entityType: 'lease',
        entityId: lease.id,
        actorId: user?.id,
        actorName: user?.name,
        details: `Renouvellement du bail ${lease.leaseRef ?? lease.id}`,
      })
      return c.json({ ok: true, data: lease }, 201)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur lors du renouvellement'
      return c.json({ ok: false, error: { code: 'INVALID_TRANSITION', message } }, 400)
    }
  },
)

leaseRoutes.post(
  '/:id/collect-deposit',
  requireAuth,
  requireRole('admin', 'manager'),
  async (c) => {
    const id = c.req.param('id')
    try {
      const lease = await leaseService.collectDeposit(id)
      if (!lease) {
        return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Bail introuvable' } }, 404)
      }
      const user = actorFromContext(c)
      await auditService.logAction({
        action: 'collect_deposit',
        entityType: 'lease',
        entityId: id,
        actorId: user?.id,
        actorName: user?.name,
        details: `Encaissement du dépôt de garantie`,
      })
      return c.json({ ok: true, data: lease })
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur lors de l'encaissement"
      return c.json({ ok: false, error: { code: 'INVALID_STATE', message } }, 400)
    }
  },
)

leaseRoutes.post(
  '/:id/return-deposit',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({
      returnDate: z.coerce.date({ required_error: 'La date de restitution est requise' }),
    }),
  ),
  async (c) => {
    const id = c.req.param('id')
    const { returnDate } = c.req.valid('json')
    try {
      const lease = await leaseService.returnDeposit(id, returnDate)
      if (!lease) {
        return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Bail introuvable' } }, 404)
      }
      const user = actorFromContext(c)
      await auditService.logAction({
        action: 'return_deposit',
        entityType: 'lease',
        entityId: id,
        actorId: user?.id,
        actorName: user?.name,
        details: `Restitution du dépôt de garantie`,
      })
      return c.json({ ok: true, data: lease })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur lors de la restitution'
      return c.json({ ok: false, error: { code: 'INVALID_STATE', message } }, 400)
    }
  },
)

leaseRoutes.get('/:id/contract/pdf', requireAuth, async (c) => {
  const id = c.req.param('id')
  const data = await leaseContractService.getLeaseContractData(id)
  if (!data) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Bail introuvable' } }, 404)
  }
  const fileName = await generateLeaseContractPdf(data)
  const { readFileSync } = await import('node:fs')
  const { resolve } = await import('node:path')
  const pdfPath = resolve(process.cwd(), 'data', 'pdfs', fileName)
  const pdfBuffer = readFileSync(pdfPath)

  c.header('Content-Type', 'application/pdf')
  c.header('Content-Disposition', `attachment; filename="contrat-${data.leaseRef ?? id}.pdf"`)
  return c.body(pdfBuffer)
})

leaseRoutes.post(
  '/:id/generate-contract',
  requireAuth,
  requireRole('admin', 'manager'),
  async (c) => {
    const id = c.req.param('id')
    const data = await leaseContractService.getLeaseContractData(id)
    if (!data) {
      return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Bail introuvable' } }, 404)
    }
    const fileName = await generateLeaseContractPdf(data)
    return c.json({
      ok: true,
      data: { fileName, leaseRef: data.leaseRef, leaseId: id },
    })
  },
)

leaseRoutes.delete('/:id', requireAuth, requireRole('admin', 'manager'), async (c) => {
  const id = c.req.param('id')
  const user = actorFromContext(c)
  await auditService.logAction({
    action: 'delete',
    entityType: 'lease',
    entityId: id,
    actorId: user?.id,
    actorName: user?.name,
    details: 'Suppression de bail',
  })
  await leaseService.deleteLease(id)
  return c.json({ ok: true, data: null })
})

leaseRoutes.get('/:id/rent-control', requireAuth, async (c) => {
  const id = c.req.param('id')
  const result = await checkLeaseCompliance(id)
  if (!result) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Bail introuvable' } }, 404)
  }
  return c.json({ ok: true, data: result })
})

leaseRoutes.post(
  '/rent-control/check',
  requireAuth,
  zValidator(
    'json',
    z.object({
      postalCode: z.string(),
      propertyType: z.enum(['apartment', 'house', 'garage', 'parking', 'commercial']),
      rooms: z.number().int().nullable().optional(),
      surfaceM2: z.number().nullable().optional(),
      rentAmountCents: z.number().int(),
    }),
  ),
  async (c) => {
    const input = c.req.valid('json')
    const result = checkRentCompliance(
      input.postalCode,
      input.propertyType,
      input.rooms ?? null,
      input.surfaceM2 ?? null,
      input.rentAmountCents,
    )
    return c.json({ ok: true, data: result })
  },
)

export { leaseRoutes }
