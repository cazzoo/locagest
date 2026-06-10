import type { api } from './api-client.ts'

export async function unwrap<T>(promise: ReturnType<typeof api.get<T>>): Promise<T> {
  const res = await promise
  if (!res.ok) throw new Error(res.error.message)
  return res.data
}
