import { asc, eq } from 'drizzle-orm'
import { recordUserChange } from '@/modules/audit/services/audit-service'
import { hashPassword } from '@/shared/lib/auth/password'
import { getDb, type Database } from '@/shared/lib/db/client'
import { users } from '@/shared/lib/db/schema'
import { DomainError } from '@/shared/lib/errors'
import type { Actor, RequestMeta } from '@/shared/types'

export type UserWrite = {
  email?: string
  password?: string
  full_name?: string
  role?: string
}

type UserRow = typeof users.$inferSelect

export function userJson(row: UserRow) {
  return {
    id: row.id,
    email: row.email,
    full_name: row.fullName,
    role: row.role,
    created_at: row.createdAt?.toISOString() ?? null,
    updated_at: row.updatedAt?.toISOString() ?? null,
  }
}

export async function listUsers() {
  const rows = await getDb().select().from(users).orderBy(asc(users.fullName))
  return rows.map(userJson)
}

export async function getUser(id: number) {
  const [row] = await getDb().select().from(users).where(eq(users.id, id)).limit(1)
  if (!row) throw new DomainError('not_found', 'Usuário não encontrado')
  return userJson(row)
}

export async function findUserByEmail(email: string) {
  const [row] = await getDb().select().from(users).where(eq(users.email, email)).limit(1)
  return row ?? null
}

export async function createUser(input: Required<Pick<UserWrite, 'email' | 'password' | 'full_name'>> & UserWrite, actor: Actor, meta: RequestMeta) {
  const existing = await findUserByEmail(input.email)
  if (existing) throw new DomainError('business', 'Email já está registrado')
  return getDb().transaction(async (tx) => {
    const db = tx as unknown as Database
    const [row] = await db
      .insert(users)
      .values({
        email: input.email,
        hashedPassword: await hashPassword(input.password),
        fullName: input.full_name,
        role: input.role ?? 'comum',
      })
      .returning()
    if (!row) throw new DomainError('business', 'Não foi possível criar o usuário')
    await recordUserChange(db, 'CREATE', row.id, actor, meta, { new: { email: row.email, full_name: row.fullName, role: row.role } }, `Usuário ${row.email} criado`)
    return userJson(row)
  })
}

export async function updateUser(id: number, input: UserWrite, actor: Actor, meta: RequestMeta) {
  return getDb().transaction(async (tx) => {
    const db = tx as unknown as Database
    const [current] = await db.select().from(users).where(eq(users.id, id)).for('update').limit(1)
    if (!current) throw new DomainError('not_found', 'Usuário não encontrado')
    if (input.email && input.email !== current.email) {
      const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email)).limit(1)
      if (taken) throw new DomainError('business', 'Email já está registrado')
    }
    const next = {
      email: input.email ?? current.email,
      fullName: input.full_name ?? current.fullName,
      role: input.role ?? current.role,
      hashedPassword: input.password ? await hashPassword(input.password) : current.hashedPassword,
      updatedAt: new Date(),
    }
    const [row] = await db.update(users).set(next).where(eq(users.id, id)).returning()
    if (!row) throw new DomainError('not_found', 'Usuário não encontrado')
    const changes: Record<string, { old: string; new: string }> = {}
    const previous = { email: current.email, full_name: current.fullName, role: current.role }
    const updated = { email: row.email, full_name: row.fullName, role: row.role }
    for (const key of ['email', 'full_name', 'role'] as const) {
      if (previous[key] !== updated[key]) changes[key] = { old: previous[key], new: updated[key] }
    }
    await recordUserChange(db, 'UPDATE', id, actor, meta, changes, `Usuário ${row.email} atualizado`)
    return userJson(row)
  })
}

export async function deleteUser(id: number, actor: Actor, meta: RequestMeta) {
  if (id === actor.id) throw new DomainError('business', 'Você não pode deletar seu próprio usuário')
  await getDb().transaction(async (tx) => {
    const db = tx as unknown as Database
    const [current] = await db.select().from(users).where(eq(users.id, id)).for('update').limit(1)
    if (!current) throw new DomainError('not_found', 'Usuário não encontrado')
    await recordUserChange(
      db,
      'DELETE',
      id,
      actor,
      meta,
      { deleted: { email: current.email, full_name: current.fullName, role: current.role } },
      `Usuário ${current.email} excluído`,
    )
    await db.delete(users).where(eq(users.id, id))
  })
}
