'use client'

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: options.method ?? 'GET',
    credentials: 'same-origin',
    headers: options.body === undefined ? undefined : { 'content-type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  if (response.status === 401 && path !== '/auth/token') {
    window.location.assign('/login')
    throw new ApiError('Sessão expirada', 401)
  }
  const text = await response.text()
  const payload: unknown = text ? JSON.parse(text) : null
  if (!response.ok) {
    const detail = typeof payload === 'object' && payload && 'detail' in payload
      ? String((payload as { detail: unknown }).detail)
      : 'Não foi possível concluir a operação'
    throw new ApiError(detail, response.status)
  }
  return payload as T
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível concluir a operação'
}

export function withoutId<T extends { id?: number }>(value: T): Omit<T, 'id'> {
  return Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'id')) as Omit<T, 'id'>
}
