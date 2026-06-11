import { zValidator } from '@hono/zod-validator'
import { getDb } from '@locagest/db'
import { users } from '@locagest/db/schema'
import {
  loginSchema,
  userCreateSchema,
  userOwnerLinksSchema,
  userProfileUpdateSchema,
} from '@locagest/shared'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { deleteCookie, setCookie } from 'hono/cookie'
import { requireAuth, requireRole } from '../middleware/auth.ts'
import {
  authenticateUser,
  createUser,
  deleteSession,
  deleteUserSessions,
  getSessionCookieName,
  getSessionDuration,
  hashPassword,
} from '../services/auth.ts'
import * as userMgmt from '../services/user-management.ts'

const auth = new Hono()

auth.post('/login', zValidator('json', loginSchema), async (c) => {
  const { email, password } = c.req.valid('json')

  const result = await authenticateUser(email, password)
  if (!result) {
    return c.json(
      {
        ok: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Email ou mot de passe incorrect' },
      },
      401,
    )
  }

  setCookie(c, getSessionCookieName(), result.sessionId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'Lax',
    maxAge: Math.floor(getSessionDuration() / 1000),
    path: '/',
  })

  return c.json({ ok: true, data: result.user })
})

auth.post('/logout', async (c) => {
  const { getCookie: gc } = await import('hono/cookie')
  const sessionId = gc(c, getSessionCookieName())
  if (sessionId) {
    await deleteSession(sessionId)
  }
  deleteCookie(c, getSessionCookieName())
  return c.json({ ok: true, data: null })
})

auth.get('/session', requireAuth, async (c) => {
  const user = c.get('user')
  const profile = await userMgmt.getUserWithOwners(user.id)
  return c.json({ ok: true, data: profile })
})

auth.put('/profile', requireAuth, zValidator('json', userProfileUpdateSchema), async (c) => {
  const user = c.get('user')
  const input = c.req.valid('json')
  const data = await userMgmt.updateUserProfile(user.id, input)
  return c.json({ ok: true, data })
})

auth.post(
  '/users',
  requireAuth,
  requireRole('admin'),
  zValidator('json', userCreateSchema),
  async (c) => {
    const input = c.req.valid('json')
    const user = await createUser(input)
    return c.json({ ok: true, data: user }, 201)
  },
)

auth.get('/users', requireAuth, requireRole('admin'), async (c) => {
  const data = await userMgmt.getAllUsersWithOwners()
  return c.json({ ok: true, data })
})

auth.get('/users/:id', requireAuth, requireRole('admin'), async (c) => {
  const id = c.req.param('id')
  const data = await userMgmt.getUserWithOwners(id)
  if (!data)
    return c.json(
      { ok: false, error: { code: 'NOT_FOUND', message: 'Utilisateur introuvable' } },
      404,
    )
  return c.json({ ok: true, data })
})

auth.put(
  '/users/:id/owners',
  requireAuth,
  requireRole('admin'),
  zValidator('json', userOwnerLinksSchema),
  async (c) => {
    const id = c.req.param('id')
    const { ownerIds } = c.req.valid('json')
    await userMgmt.setUserOwners(id, ownerIds)
    const data = await userMgmt.getUserWithOwners(id)
    return c.json({ ok: true, data })
  },
)

auth.put(
  '/users/:id',
  requireAuth,
  requireRole('admin'),
  zValidator('json', userCreateSchema.partial()),
  async (c) => {
    const id = c.req.param('id')
    const input = c.req.valid('json')
    const db = getDb()
    const now = new Date()

    const updates: Record<string, unknown> = { updatedAt: now }
    if (input.email) updates.email = input.email
    if (input.name) updates.name = input.name
    if (input.role) updates.role = input.role
    if (input.password) updates.passwordHash = await hashPassword(input.password)

    await db.update(users).set(updates).where(eq(users.id, id))
    const [updated] = await db
      .select({ id: users.id, email: users.email, name: users.name, role: users.role })
      .from(users)
      .where(eq(users.id, id))
      .limit(1)

    return c.json({ ok: true, data: updated })
  },
)

auth.delete('/users/:id', requireAuth, requireRole('admin'), async (c) => {
  const id = c.req.param('id')
  const current = c.get('user')
  if (current?.id === id) {
    return c.json(
      {
        ok: false,
        error: { code: 'BAD_REQUEST', message: 'Vous ne pouvez pas supprimer votre propre compte' },
      },
      400,
    )
  }

  await deleteUserSessions(id)
  const db = getDb()
  await db.delete(users).where(eq(users.id, id))
  return c.json({ ok: true, data: null })
})

auth.post('/setup', async (c) => {
  const db = getDb()
  const [existing] = await db.select().from(users).limit(1)
  if (existing) {
    return c.json(
      { ok: false, error: { code: 'ALREADY_SETUP', message: "L'application est déjà configurée" } },
      409,
    )
  }

  const body = await c.req.json<{ email: string; name: string; password: string }>()
  if (!body.email || !body.name || !body.password || body.password.length < 8) {
    return c.json(
      {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Tous les champs sont requis (mot de passe ≥ 8 caractères)',
        },
      },
      400,
    )
  }

  const user = await createUser({
    email: body.email,
    name: body.name,
    password: body.password,
    role: 'admin',
  })

  const result = await authenticateUser(body.email, body.password)
  if (result) {
    setCookie(c, getSessionCookieName(), result.sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'Lax',
      maxAge: Math.floor(getSessionDuration() / 1000),
      path: '/',
    })
  }

  return c.json({ ok: true, data: user }, 201)
})

auth.get('/check-setup', async (c) => {
  const db = getDb()
  const [existing] = await db.select({ id: users.id }).from(users).limit(1)
  return c.json({ ok: true, data: { hasUsers: !!existing } })
})

auth.post('/dev-seed', async (c) => {
  if (process.env.NODE_ENV === 'production') {
    return c.json(
      { ok: false, error: { code: 'FORBIDDEN', message: 'Unavailable in production' } },
      403,
    )
  }

  const { runSeed } = await import('../services/seed.ts')
  const result = await runSeed()

  return c.json({
    ok: true,
    data: {
      message: `Données seedées : ${result.seeded.join(', ') || 'aucune nouvelle'}`,
      seeded: result.seeded,
      skipped: result.skipped,
      users: [
        {
          email: 'admin@locagest.fr',
          name: 'Admin LocaGest',
          role: 'admin',
          password: 'Test1234!',
        },
        {
          email: 'manager@locagest.fr',
          name: 'Marie Dupont',
          role: 'manager',
          password: 'Test1234!',
        },
        {
          email: 'viewer@locagest.fr',
          name: 'Jean Observateur',
          role: 'viewer',
          password: 'Test1234!',
        },
      ],
    },
  })
})

export const authRoutes = auth
