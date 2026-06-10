import { Hono } from 'hono'

const api = new Hono()

api.get('/', (c) => c.json({ ok: true, data: { message: 'LocaGest API v1' } }))

export const apiRoutes = api
