import { getDb } from '@locagest/db'
import { sessions, users } from '@locagest/db/schema'
import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { generateId } from '../lib/utils.ts'

const SESSION_COOKIE_NAME = 'locagest_session'
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export async function createUser(input: {
  email: string
  name: string
  password: string
  role?: 'admin' | 'manager' | 'viewer'
}): Promise<{ id: string; email: string; name: string; role: string }> {
  const db = getDb()
  const id = generateId()
  const passwordHash = await hashPassword(input.password)
  const now = new Date()

  await db.insert(users).values({
    id,
    email: input.email,
    name: input.name,
    passwordHash,
    role: input.role ?? 'admin',
    createdAt: now,
    updatedAt: now,
  })

  return { id, email: input.email, name: input.name, role: input.role ?? 'admin' }
}

export async function authenticateUser(
  email: string,
  password: string,
): Promise<{
  user: { id: string; email: string; name: string; role: string }
  sessionId: string
} | null> {
  const db = getDb()

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1)
  if (!user) return null

  const valid = await verifyPassword(password, user.passwordHash)
  if (!valid) return null

  const sessionId = generateId()
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS)

  await db.insert(sessions).values({
    id: sessionId,
    userId: user.id,
    expiresAt,
  })

  return {
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    sessionId,
  }
}

export async function validateSession(
  sessionId: string,
): Promise<{ id: string; email: string; name: string; role: string } | null> {
  const db = getDb()
  const now = new Date()

  const [session] = await db.select().from(sessions).where(eq(sessions.id, sessionId)).limit(1)
  if (!session) return null
  if (session.expiresAt < now) {
    await db.delete(sessions).where(eq(sessions.id, sessionId))
    return null
  }

  const [user] = await db.select().from(users).where(eq(users.id, session.userId)).limit(1)
  if (!user) return null

  return { id: user.id, email: user.email, name: user.name, role: user.role }
}

export async function deleteSession(sessionId: string): Promise<void> {
  const db = getDb()
  await db.delete(sessions).where(eq(sessions.id, sessionId))
}

export async function deleteUserSessions(userId: string): Promise<void> {
  const db = getDb()
  await db.delete(sessions).where(eq(sessions.userId, userId))
}

export function getSessionCookieName(): string {
  return SESSION_COOKIE_NAME
}

export function getSessionDuration(): number {
  return SESSION_DURATION_MS
}

export function sanitizeUser(user: Record<string, unknown>): {
  id: string
  email: string
  name: string
  role: string
} {
  return {
    id: user.id as string,
    email: user.email as string,
    name: user.name as string,
    role: user.role as string,
  }
}
