import { getCookie } from 'hono/cookie'
import { createMiddleware } from 'hono/factory'
import { getSessionCookieName, validateSession } from '../services/auth.ts'

type AuthEnv = {
  Variables: {
    user: { id: string; email: string; name: string; role: string } | null
  }
}

export const authMiddleware = createMiddleware<AuthEnv>(async (c, next) => {
  const sessionId = getCookie(c, getSessionCookieName())
  if (!sessionId) {
    c.set('user', null)
    return next()
  }

  const user = await validateSession(sessionId)
  c.set('user', user)
  return next()
})

export const requireAuth = createMiddleware<AuthEnv>(async (c, next) => {
  const sessionId = getCookie(c, getSessionCookieName())
  if (!sessionId) {
    return c.json({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Non authentifié' } }, 401)
  }

  const user = await validateSession(sessionId)
  if (!user) {
    return c.json({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Session invalide' } }, 401)
  }

  c.set('user', user)
  return next()
})

export const requireRole = (...roles: string[]) =>
  createMiddleware<AuthEnv>(async (c, next) => {
    const user = c.get('user')
    if (!user) {
      return c.json({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Non authentifié' } }, 401)
    }
    if (!roles.includes(user.role)) {
      return c.json({ ok: false, error: { code: 'FORBIDDEN', message: 'Accès refusé' } }, 403)
    }
    return next()
  })
