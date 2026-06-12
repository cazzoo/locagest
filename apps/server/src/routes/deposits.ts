import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import * as depositService from '../services/deposit.ts'
import { generateDepositReturnPdf } from '../services/pdf-generator.ts'

const depositRoutes = new Hono()

depositRoutes.get('/:leaseId/timeline', requireAuth, async (c) => {
  const leaseId = c.req.param('leaseId')
  const timeline = await depositService.getDepositTimeline(leaseId)
  return c.json({ ok: true, data: timeline })
})

depositRoutes.get('/:leaseId/deductions', requireAuth, async (c) => {
  const leaseId = c.req.param('leaseId')
  const deductions = await depositService.listDeductions(leaseId)
  return c.json({ ok: true, data: deductions })
})

depositRoutes.post(
  '/:leaseId/deductions',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({
      category: z.enum(['repair', 'cleaning', 'unpaid_rent', 'unpaid_charges', 'damage', 'other']),
      description: z.string().min(1),
      amount: z.number().int().min(1),
      inventoryItemId: z.string().optional(),
    }),
  ),
  async (c) => {
    const leaseId = c.req.param('leaseId')
    const input = c.req.valid('json')
    const deduction = await depositService.addDeduction({ leaseId, ...input })
    return c.json({ ok: true, data: deduction }, 201)
  },
)

depositRoutes.delete(
  '/:leaseId/deductions/:deductionId',
  requireAuth,
  requireRole('admin', 'manager'),
  async (c) => {
    const deductionId = c.req.param('deductionId')
    await depositService.deleteDeduction(deductionId)
    return c.json({ ok: true, data: null })
  },
)

depositRoutes.get('/:leaseId/suggest-deductions', requireAuth, async (c) => {
  const leaseId = c.req.param('leaseId')
  const suggestions = await depositService.suggestDeductionsFromInventory(leaseId)
  return c.json({ ok: true, data: suggestions })
})

depositRoutes.post(
  '/:leaseId/collect',
  requireAuth,
  requireRole('admin', 'manager'),
  async (c) => {
    const leaseId = c.req.param('leaseId')
    await depositService.collectDeposit(leaseId)
    return c.json({ ok: true, data: { collected: true } })
  },
)

depositRoutes.post(
  '/:leaseId/return',
  requireAuth,
  requireRole('admin', 'manager'),
  zValidator(
    'json',
    z.object({
      returnDate: z.string().transform((v) => new Date(v)),
    }),
  ),
  async (c) => {
    const leaseId = c.req.param('leaseId')
    const { returnDate } = c.req.valid('json')
    await depositService.returnDeposit(leaseId, returnDate)
    return c.json({ ok: true, data: { returned: true } })
  },
)

depositRoutes.get('/:leaseId/return-letter-pdf', requireAuth, async (c) => {
  const leaseId = c.req.param('leaseId')
  const data = await depositService.getDepositReturnLetterData(leaseId)
  const fileName = await generateDepositReturnPdf(data)
  return c.json({ ok: true, data: { fileName } })
})

export { depositRoutes }
