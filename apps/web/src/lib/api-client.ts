/// <reference types="vite/client" />
// biome-ignore lint/complexity/useLiteralKeys: tsc noPropertyAccessFromIndexSignature requires bracket access
const API_BASE = import.meta.env['VITE_API_URL'] ?? ''

export { API_BASE }

type ApiResult<T> =
  | { ok: true; data: T }
  | {
      ok: false
      error: { code: string; message: string; details?: Array<{ field: string; message: string }> }
    }

async function request<T>(path: string, options?: RequestInit): Promise<ApiResult<T>> {
  const url = `${API_BASE}${path}`
  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })

  const body = await res.json()
  return body as ApiResult<T>
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),

  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    }),

  put: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    }),

  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    }),

  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),

  upload: async <T>(path: string, formData: FormData): Promise<ApiResult<T>> => {
    const url = `${API_BASE}${path}`
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    })
    return (await res.json()) as ApiResult<T>
  },
}
