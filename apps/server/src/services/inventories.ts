import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { getDb } from '@locagest/db'
import {
  inventories,
  inventoryAttachments,
  inventoryItems,
  inventoryRooms,
} from '@locagest/db/schema'
import { and, asc, desc, eq } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'

const UPLOAD_DIR = resolve(process.cwd(), 'data', 'uploads', 'inventories')

async function ensureUploadDir(): Promise<void> {
  await mkdir(UPLOAD_DIR, { recursive: true })
}

// ─── INVENTORY CRUD ────────────────────────────────────────────

export async function listInventories(filters?: {
  leaseId?: string
  type?: string
  status?: string
}) {
  const db = getDb()
  const conditions = []
  if (filters?.leaseId) conditions.push(eq(inventories.leaseId, filters.leaseId))
  if (filters?.type)
    conditions.push(eq(inventories.type, filters.type as 'entry' | 'exit' | 'intermediate'))
  if (filters?.status)
    conditions.push(
      eq(inventories.status, filters.status as 'draft' | 'in_progress' | 'completed' | 'signed'),
    )

  if (conditions.length > 0) {
    return db
      .select()
      .from(inventories)
      .where(and(...conditions))
      .orderBy(desc(inventories.createdAt))
  }
  return db.select().from(inventories).orderBy(desc(inventories.createdAt))
}

export async function getInventory(id: string) {
  const db = getDb()
  const [inventory] = await db.select().from(inventories).where(eq(inventories.id, id)).limit(1)
  return inventory ?? null
}

export async function getInventoryWithDetails(id: string) {
  const db = getDb()
  const inventory = await getInventory(id)
  if (!inventory) return null

  const rooms = await db
    .select()
    .from(inventoryRooms)
    .where(eq(inventoryRooms.inventoryId, id))
    .orderBy(asc(inventoryRooms.sortOrder))

  const items = await db.select().from(inventoryItems).orderBy(asc(inventoryItems.sortOrder))

  const attachments = await db
    .select()
    .from(inventoryAttachments)
    .where(eq(inventoryAttachments.inventoryId, id))

  const roomsWithItems = rooms.map((room) => ({
    ...room,
    items: items.filter((item) => item.roomId === room.id),
  }))

  return { ...inventory, rooms: roomsWithItems, attachments }
}

export async function createInventory(input: {
  leaseId: string
  type: string
  date?: Date
  conductedBy?: string
  rooms?: Array<{
    roomName: string
    roomType: string
    items?: Array<{
      itemName: string
      itemType: string
      condition: string
    }>
  }>
}) {
  const db = getDb()
  const id = generateId()
  const now = new Date()

  await db.insert(inventories).values({
    id,
    leaseId: input.leaseId,
    type: input.type as 'entry' | 'exit' | 'intermediate',
    status: 'draft',
    date: input.date ?? null,
    conductedBy: input.conductedBy ?? null,
    propertyCondition: null,
    generalNotes: null,
    landlordSignature: null,
    tenantSignature: null,
    signedAt: null,
    pdfPath: null,
    createdAt: now,
    updatedAt: now,
  })

  if (input.rooms && input.rooms.length > 0) {
    for (let rIdx = 0; rIdx < input.rooms.length; rIdx++) {
      const roomInput = input.rooms[rIdx]
      const roomId = generateId()

      await db.insert(inventoryRooms).values({
        id: roomId,
        inventoryId: id,
        roomName: roomInput.roomName,
        roomType: roomInput.roomType as
          | 'living_room'
          | 'kitchen'
          | 'bedroom'
          | 'bathroom'
          | 'toilet'
          | 'entrance'
          | 'balcony'
          | 'garage'
          | 'other',
        overallCondition: null,
        notes: null,
        sortOrder: rIdx,
      })

      if (roomInput.items && roomInput.items.length > 0) {
        for (let iIdx = 0; iIdx < roomInput.items.length; iIdx++) {
          const itemInput = roomInput.items[iIdx]
          await db.insert(inventoryItems).values({
            id: generateId(),
            roomId,
            itemName: itemInput.itemName,
            itemType: itemInput.itemType as
              | 'wall'
              | 'floor'
              | 'ceiling'
              | 'window'
              | 'door'
              | 'fixture'
              | 'appliance'
              | 'furniture'
              | 'other',
            condition: itemInput.condition as 'good' | 'fair' | 'poor' | 'new' | 'damaged',
            description: null,
            photoPaths: null,
            requiresRepair: false,
            repairEstimate: null,
            notes: null,
            sortOrder: iIdx,
          })
        }
      }
    }
  }

  return getInventoryWithDetails(id)
}

export async function updateInventory(
  id: string,
  input: {
    type?: string
    status?: string
    date?: Date | null
    conductedBy?: string | null
    propertyCondition?: string | null
    generalNotes?: string | null
  },
) {
  const db = getDb()
  const updates: Record<string, unknown> = { updatedAt: new Date() }
  if (input.type !== undefined) updates.type = input.type
  if (input.status !== undefined) updates.status = input.status
  if (input.date !== undefined) updates.date = input.date
  if (input.conductedBy !== undefined) updates.conductedBy = input.conductedBy
  if (input.propertyCondition !== undefined) updates.propertyCondition = input.propertyCondition
  if (input.generalNotes !== undefined) updates.generalNotes = input.generalNotes

  await db.update(inventories).set(updates).where(eq(inventories.id, id))
  return getInventory(id)
}

export async function deleteInventory(id: string) {
  const db = getDb()
  await db.delete(inventories).where(eq(inventories.id, id))
}

// ─── ROOMS ─────────────────────────────────────────────────────

export async function addRoom(inventoryId: string, input: { roomName: string; roomType: string }) {
  const db = getDb()
  const existingRooms = await db
    .select()
    .from(inventoryRooms)
    .where(eq(inventoryRooms.inventoryId, inventoryId))

  const id = generateId()
  await db.insert(inventoryRooms).values({
    id,
    inventoryId,
    roomName: input.roomName,
    roomType: input.roomType as
      | 'living_room'
      | 'kitchen'
      | 'bedroom'
      | 'bathroom'
      | 'toilet'
      | 'entrance'
      | 'balcony'
      | 'garage'
      | 'other',
    overallCondition: null,
    notes: null,
    sortOrder: existingRooms.length,
  })

  const [room] = await db.select().from(inventoryRooms).where(eq(inventoryRooms.id, id)).limit(1)
  return room
}

export async function updateRoom(
  roomId: string,
  input: {
    roomName?: string
    roomType?: string
    overallCondition?: string | null
    notes?: string | null
    sortOrder?: number
  },
) {
  const db = getDb()
  const updates: Record<string, unknown> = {}
  if (input.roomName !== undefined) updates.roomName = input.roomName
  if (input.roomType !== undefined) updates.roomType = input.roomType
  if (input.overallCondition !== undefined) updates.overallCondition = input.overallCondition
  if (input.notes !== undefined) updates.notes = input.notes
  if (input.sortOrder !== undefined) updates.sortOrder = input.sortOrder

  await db.update(inventoryRooms).set(updates).where(eq(inventoryRooms.id, roomId))
  const [room] = await db
    .select()
    .from(inventoryRooms)
    .where(eq(inventoryRooms.id, roomId))
    .limit(1)
  return room
}

export async function deleteRoom(roomId: string) {
  const db = getDb()
  await db.delete(inventoryRooms).where(eq(inventoryRooms.id, roomId))
}

// ─── ITEMS ─────────────────────────────────────────────────────

export async function addItem(
  roomId: string,
  input: {
    itemName: string
    itemType: string
    condition: string
    description?: string
    requiresRepair?: boolean
    repairEstimate?: number
    notes?: string
  },
) {
  const db = getDb()
  const existingItems = await db
    .select()
    .from(inventoryItems)
    .where(eq(inventoryItems.roomId, roomId))

  const id = generateId()
  await db.insert(inventoryItems).values({
    id,
    roomId,
    itemName: input.itemName,
    itemType: input.itemType as
      | 'wall'
      | 'floor'
      | 'ceiling'
      | 'window'
      | 'door'
      | 'fixture'
      | 'appliance'
      | 'furniture'
      | 'other',
    condition: input.condition as 'good' | 'fair' | 'poor' | 'new' | 'damaged',
    description: input.description ?? null,
    photoPaths: null,
    requiresRepair: input.requiresRepair ?? false,
    repairEstimate: input.repairEstimate ?? null,
    notes: input.notes ?? null,
    sortOrder: existingItems.length,
  })

  const [item] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, id)).limit(1)
  return item
}

export async function updateItem(
  itemId: string,
  input: {
    itemName?: string
    itemType?: string
    condition?: string
    description?: string | null
    requiresRepair?: boolean
    repairEstimate?: number | null
    notes?: string | null
    sortOrder?: number
  },
) {
  const db = getDb()
  const updates: Record<string, unknown> = {}
  if (input.itemName !== undefined) updates.itemName = input.itemName
  if (input.itemType !== undefined) updates.itemType = input.itemType
  if (input.condition !== undefined) updates.condition = input.condition
  if (input.description !== undefined) updates.description = input.description
  if (input.requiresRepair !== undefined) updates.requiresRepair = input.requiresRepair
  if (input.repairEstimate !== undefined) updates.repairEstimate = input.repairEstimate
  if (input.notes !== undefined) updates.notes = input.notes
  if (input.sortOrder !== undefined) updates.sortOrder = input.sortOrder

  await db.update(inventoryItems).set(updates).where(eq(inventoryItems.id, itemId))
  const [item] = await db
    .select()
    .from(inventoryItems)
    .where(eq(inventoryItems.id, itemId))
    .limit(1)
  return item
}

export async function deleteItem(itemId: string) {
  const db = getDb()
  await db.delete(inventoryItems).where(eq(inventoryItems.id, itemId))
}

// ─── PHOTO ATTACHMENTS ─────────────────────────────────────────

export async function uploadAttachment(
  inventoryId: string,
  file: { name: string; size: number; type: string; data: ArrayBuffer },
  meta: {
    roomId?: string
    caption?: string
    itemId?: string
  },
) {
  await ensureUploadDir()
  const db = getDb()
  const id = generateId()
  const ext = file.name.includes('.') ? `.${file.name.split('.').pop()}` : ''
  const storedName = `${id}${ext}`
  const filePath = resolve(UPLOAD_DIR, storedName)

  await writeFile(filePath, Buffer.from(file.data))

  await db.insert(inventoryAttachments).values({
    id,
    inventoryId,
    roomId: meta.roomId ?? null,
    filePath: `inventories/${storedName}`,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
    caption: meta.caption ?? null,
    takenAt: new Date(),
  })

  if (meta.itemId) {
    const db2 = getDb()
    const [item] = await db2
      .select()
      .from(inventoryItems)
      .where(eq(inventoryItems.id, meta.itemId))
      .limit(1)
    if (item) {
      const existingPaths: string[] = item.photoPaths ? JSON.parse(item.photoPaths as string) : []
      existingPaths.push(`inventories/${storedName}`)
      await db2
        .update(inventoryItems)
        .set({ photoPaths: JSON.stringify(existingPaths) })
        .where(eq(inventoryItems.id, meta.itemId))
    }
  }

  const [attachment] = await db
    .select()
    .from(inventoryAttachments)
    .where(eq(inventoryAttachments.id, id))
    .limit(1)
  return attachment
}

export async function listAttachments(inventoryId: string, roomId?: string) {
  const db = getDb()
  if (roomId) {
    return db
      .select()
      .from(inventoryAttachments)
      .where(
        and(
          eq(inventoryAttachments.inventoryId, inventoryId),
          eq(inventoryAttachments.roomId, roomId),
        ),
      )
  }
  return db
    .select()
    .from(inventoryAttachments)
    .where(eq(inventoryAttachments.inventoryId, inventoryId))
}

export function getAttachmentFilePath(relativePath: string): string {
  return resolve(process.cwd(), 'data', 'uploads', relativePath)
}

// ─── SIGNATURES ────────────────────────────────────────────────

export async function saveSignatures(
  id: string,
  input: {
    landlordSignature?: string
    tenantSignature?: string
  },
) {
  const db = getDb()
  const updates: Record<string, unknown> = { updatedAt: new Date(), signedAt: new Date() }
  if (input.landlordSignature !== undefined) updates.landlordSignature = input.landlordSignature
  if (input.tenantSignature !== undefined) updates.tenantSignature = input.tenantSignature

  if (input.landlordSignature && input.tenantSignature) {
    updates.status = 'signed'
  }

  await db.update(inventories).set(updates).where(eq(inventories.id, id))
  return getInventory(id)
}

// ─── ENTRY / EXIT COMPARISON ───────────────────────────────────

export async function getEntryExitComparison(leaseId: string) {
  const db = getDb()

  const entryInventory = await db
    .select()
    .from(inventories)
    .where(and(eq(inventories.leaseId, leaseId), eq(inventories.type, 'entry')))
    .limit(1)

  const exitInventory = await db
    .select()
    .from(inventories)
    .where(and(eq(inventories.leaseId, leaseId), eq(inventories.type, 'exit')))
    .limit(1)

  const entry = entryInventory[0] ?? null
  const exit = exitInventory[0] ?? null

  if (!entry && !exit) return null

  const entryDetails = entry ? await getInventoryWithDetails(entry.id) : null
  const exitDetails = exit ? await getInventoryWithDetails(exit.id) : null

  const entryRooms = entryDetails?.rooms ?? []
  const exitRooms = exitDetails?.rooms ?? []

  const rooms: Array<{
    roomName: string
    roomType: string
    entryCondition: string | null
    exitCondition: string | null
    items: Array<{
      itemName: string
      itemType: string
      entryCondition: string | null
      exitCondition: string | null
      requiresRepair: boolean
      repairEstimate: number | null
      deteriorated: boolean
    }>
  }> = []

  const allRoomTypes = new Set([
    ...entryRooms.map((r) => r.roomType),
    ...exitRooms.map((r) => r.roomType),
  ])

  for (const roomType of allRoomTypes) {
    const eRoom = entryRooms.find((r) => r.roomType === roomType)
    const xRoom = exitRooms.find((r) => r.roomType === roomType)

    const allItemNames = new Set([
      ...(eRoom?.items.map((i) => i.itemName) ?? []),
      ...(xRoom?.items.map((i) => i.itemName) ?? []),
    ])

    const comparisonItems = Array.from(allItemNames).map((itemName) => {
      const eItem = eRoom?.items.find((i) => i.itemName === itemName)
      const xItem = xRoom?.items.find((i) => i.itemName === itemName)

      const conditionOrder = ['new', 'good', 'fair', 'poor', 'damaged'] as const
      const entryIdx = eItem
        ? conditionOrder.indexOf(eItem.condition as (typeof conditionOrder)[number])
        : -1
      const exitIdx = xItem
        ? conditionOrder.indexOf(xItem.condition as (typeof conditionOrder)[number])
        : -1

      return {
        itemName,
        itemType: (xItem ?? eItem)?.itemType ?? 'other',
        entryCondition: eItem?.condition ?? null,
        exitCondition: xItem?.condition ?? null,
        requiresRepair: xItem?.requiresRepair ?? false,
        repairEstimate: xItem?.repairEstimate ?? null,
        deteriorated: exitIdx > entryIdx && entryIdx >= 0,
      }
    })

    rooms.push({
      roomName: (xRoom ?? eRoom)?.roomName ?? roomType,
      roomType,
      entryCondition: eRoom?.overallCondition ?? null,
      exitCondition: xRoom?.overallCondition ?? null,
      items: comparisonItems,
    })
  }

  return {
    entry: entryDetails,
    exit: exitDetails,
    rooms,
    totalRepairEstimate: rooms.reduce(
      (sum, room) =>
        sum +
        room.items.reduce(
          (itemSum, item) => itemSum + (item.requiresRepair ? (item.repairEstimate ?? 0) : 0),
          0,
        ),
      0,
    ),
  }
}
