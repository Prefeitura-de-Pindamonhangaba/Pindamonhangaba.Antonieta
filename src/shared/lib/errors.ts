export type ErrorKind = 'validation' | 'unauthorized' | 'forbidden' | 'not_found' | 'conflict' | 'business'

export class DomainError extends Error {
  readonly kind: ErrorKind

  constructor(kind: ErrorKind, message: string) {
    super(message)
    this.name = 'DomainError'
    this.kind = kind
  }
}

export function statusFor(kind: ErrorKind): number {
  const status: Record<ErrorKind, number> = {
    validation: 422,
    unauthorized: 401,
    forbidden: 403,
    not_found: 404,
    conflict: 409,
    business: 400,
  }
  return status[kind]
}

export function isUniqueViolation(error: unknown): boolean {
  const seen = new Set<unknown>()
  let current: unknown = error
  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current)
    const record = current as { code?: string; message?: string; cause?: unknown }
    if (record.code === '23505') return true
    if (typeof record.message === 'string' && /duplicate key|unique constraint/i.test(record.message)) return true
    current = record.cause
  }
  return false
}
