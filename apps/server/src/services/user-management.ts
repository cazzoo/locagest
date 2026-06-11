import { getDb } from '@locagest/db'
import { owners, userOwners, users } from '@locagest/db/schema'
import { eq } from 'drizzle-orm'
import { hashPassword } from './auth.ts'

export interface UserWithOwners {
  id: string
  email: string
  name: string
  role: string
  createdAt: Date
  updatedAt: Date
  linkedOwners: Array<{
    id: string
    type: string
    name: string
    email: string | null
  }>
}

export async function getAllUsersWithOwners(): Promise<UserWithOwners[]> {
  const db = getDb()
  const allUsers = await db.select().from(users).orderBy(users.name)

  const allLinks = await db
    .select({
      userId: userOwners.userId,
      ownerId: userOwners.ownerId,
      ownerType: owners.type,
      ownerName: owners.name,
      ownerEmail: owners.email,
    })
    .from(userOwners)
    .innerJoin(owners, eq(userOwners.ownerId, owners.id))

  const linksByUser = new Map<string, UserWithOwners['linkedOwners']>()
  for (const link of allLinks) {
    const list = linksByUser.get(link.userId) ?? []
    list.push({
      id: link.ownerId,
      type: link.ownerType,
      name: link.ownerName,
      email: link.ownerEmail,
    })
    linksByUser.set(link.userId, list)
  }

  return allUsers.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    linkedOwners: linksByUser.get(u.id) ?? [],
  }))
}

export async function getUserWithOwners(userId: string): Promise<UserWithOwners | null> {
  const db = getDb()
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1)
  if (!user) return null

  const links = await db
    .select({
      ownerId: userOwners.ownerId,
      ownerType: owners.type,
      ownerName: owners.name,
      ownerEmail: owners.email,
    })
    .from(userOwners)
    .innerJoin(owners, eq(userOwners.ownerId, owners.id))
    .where(eq(userOwners.userId, userId))

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    linkedOwners: links.map((l) => ({
      id: l.ownerId,
      type: l.ownerType,
      name: l.ownerName,
      email: l.ownerEmail,
    })),
  }
}

export async function setUserOwners(userId: string, ownerIds: string[]): Promise<void> {
  const db = getDb()
  await db.delete(userOwners).where(eq(userOwners.userId, userId))
  if (ownerIds.length > 0) {
    await db.insert(userOwners).values(
      ownerIds.map((ownerId) => ({
        userId,
        ownerId,
      })),
    )
  }
}

export async function updateUserProfile(
  userId: string,
  input: { name?: string; email?: string },
): Promise<{ id: string; email: string; name: string; role: string }> {
  const db = getDb()
  const updates: Record<string, unknown> = { updatedAt: new Date() }
  if (input.name) updates.name = input.name
  if (input.email) updates.email = input.email

  await db.update(users).set(updates).where(eq(users.id, userId))
  const [updated] = await db
    .select({ id: users.id, email: users.email, name: users.name, role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)

  return updated
}

export async function updateUserPassword(userId: string, newPassword: string): Promise<void> {
  const db = getDb()
  const passwordHash = await hashPassword(newPassword)
  await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, userId))
}

export async function getLinkedOwnerIds(userId: string): Promise<string[]> {
  const db = getDb()
  const links = await db
    .select({ ownerId: userOwners.ownerId })
    .from(userOwners)
    .where(eq(userOwners.userId, userId))
  return links.map((l) => l.ownerId)
}
