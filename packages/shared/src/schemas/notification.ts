import { z } from 'zod'

export const notificationConfigSchema = z.object({
  id: z.string(),
  channel: z.enum(['email', 'ntfy', 'gotify', 'webhook']),
  enabled: z.boolean(),
  config: z.record(z.unknown()),
  createdAt: z.date(),
  updatedAt: z.date(),
})
