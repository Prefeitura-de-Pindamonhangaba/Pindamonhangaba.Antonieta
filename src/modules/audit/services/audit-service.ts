import { and, desc, eq, type SQL } from 'drizzle-orm'
import { getDb, type Database } from '@/shared/lib/db/client'
import { auditLogs, beneficiary, distribution, rationInput, rationStock } from '@/shared/lib/db/schema'
import type { Actor, RequestMeta } from '@/shared/types'

type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE'

const tables = {
  Beneficiary: beneficiary,
  RationStock: rationStock,
  RationInput: rationInput,
  Distribution: distribution,
} as const

export async function recordChange(
  db: Database,
  action: AuditAction,
  entityType: keyof typeof tables,
  entityId: number,
  actor: Actor | null,
  meta: RequestMeta | null,
  fields: string[],
): Promise<void> {
  if (!actor) return
  const table = tables[entityType]
  if (action === 'CREATE') {
    await db.update(table).set({ createdBy: actor.id }).where(eq(table.id, entityId))
  } else if (action === 'UPDATE') {
    await db.update(table).set({ updatedBy: actor.id }).where(eq(table.id, entityId))
  }
  await db.insert(auditLogs).values({
    userId: actor.id,
    userEmail: actor.email,
    action,
    entityType,
    entityId,
    description: `${entityType} ${action}`,
    changes: { fields: [...fields].sort() },
    ipAddress: meta?.ip ?? null,
    userAgent: meta?.userAgent ?? null,
  })
}

export async function recordLogin(actor: Actor, meta: RequestMeta): Promise<void> {
  await getDb().insert(auditLogs).values({
    userId: actor.id,
    userEmail: actor.email,
    action: 'LOGIN_SUCCESS',
    entityType: 'User',
    entityId: actor.id,
    description: 'Login realizado',
    changes: {},
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
  })
}

export async function recordUserChange(
  db: Database,
  action: AuditAction,
  entityId: number,
  actor: Actor,
  meta: RequestMeta,
  changes: Record<string, unknown>,
  description: string,
): Promise<void> {
  await db.insert(auditLogs).values({
    userId: actor.id,
    userEmail: actor.email,
    action,
    entityType: 'User',
    entityId,
    description,
    changes,
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
  })
}

export async function listAudit(filters: {
  action?: string
  userId?: number
  entityType?: string
  entityId?: number
  limit: number
  offset: number
}) {
  const conditions: SQL[] = []
  if (filters.action) conditions.push(eq(auditLogs.action, filters.action))
  if (filters.userId != null) conditions.push(eq(auditLogs.userId, filters.userId))
  if (filters.entityType) conditions.push(eq(auditLogs.entityType, filters.entityType))
  if (filters.entityId != null) conditions.push(eq(auditLogs.entityId, filters.entityId))
  const where = conditions.length > 0 ? and(...conditions) : undefined
  const rows = await getDb()
    .select()
    .from(auditLogs)
    .where(where)
    .orderBy(desc(auditLogs.id))
    .limit(filters.limit)
    .offset(filters.offset)
  return rows.map((row) => ({
    id: row.id,
    user_id: row.userId,
    user_email: row.userEmail,
    action: row.action,
    entity_type: row.entityType,
    entity_id: row.entityId,
    description: row.description,
    changes: row.changes,
    ip_address: row.ipAddress,
    user_agent: row.userAgent,
    created_at: row.createdAt?.toISOString() ?? null,
  }))
}
