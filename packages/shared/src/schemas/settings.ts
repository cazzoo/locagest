import { z } from 'zod'

export const settingSchema = z.object({
  key: z.string(),
  value: z.string(),
  updatedAt: z.date(),
})
