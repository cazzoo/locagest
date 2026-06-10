import type { z } from 'zod'
import type {
  chargeSchema,
  documentSchema,
  inventoryItemSchema,
  inventoryRoomSchema,
  inventorySchema,
  leaseSchema,
  legalUpdateSchema,
  notificationConfigSchema,
  ownerSchema,
  propertySchema,
  rentPaymentSchema,
  settingSchema,
  taskSchema,
  tenantSchema,
  userSchema,
} from '../schemas/index.ts'

export type Owner = z.infer<typeof ownerSchema>
export type Property = z.infer<typeof propertySchema>
export type Tenant = z.infer<typeof tenantSchema>
export type Lease = z.infer<typeof leaseSchema>
export type RentPayment = z.infer<typeof rentPaymentSchema>
export type Charge = z.infer<typeof chargeSchema>
export type Document = z.infer<typeof documentSchema>
export type Inventory = z.infer<typeof inventorySchema>
export type InventoryRoom = z.infer<typeof inventoryRoomSchema>
export type InventoryItem = z.infer<typeof inventoryItemSchema>
export type Task = z.infer<typeof taskSchema>
export type LegalUpdate = z.infer<typeof legalUpdateSchema>
export type NotificationConfig = z.infer<typeof notificationConfigSchema>
export type User = z.infer<typeof userSchema>
export type Setting = z.infer<typeof settingSchema>

export type ApiResponse<T> = {
  ok: true
  data: T
}

export type ApiError = {
  ok: false
  error: {
    code: string
    message: string
    details?: Array<{ field: string; message: string }>
  }
}

export type PaginatedResponse<T> = ApiResponse<T[]> & {
  meta: {
    total: number
    page: number
    perPage: number
    totalPages: number
  }
}

export type ApiResult<T> = ApiResponse<T> | ApiError
