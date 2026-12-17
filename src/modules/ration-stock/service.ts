import { asc, count, eq } from 'drizzle-orm'
import { getDb, type Database } from '@/shared/lib/db/client'
import { distribution, rationInput, rationStock } from '@/shared/lib/db/schema'
import { DomainError, isUniqueViolation } from '@/shared/lib/errors'
import type { Actor, Page, RequestMeta } from '@/shared/types'
import { recordChange } from '@/modules/audit/services/audit-service'

export type StockInput = { name: string; description: string; unit: string; stock: number }
export type StockMetadata = { id: number; name: string; description: string }

type StockRow = typeof rationStock.$inferSelect

export function stockJson(row: StockRow) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    unit: row.unit,
    stock: Number(row.stock),
    created_by: row.createdBy,
    updated_by: row.updatedBy,
  }
}

export async function listStock(page: Page) {
  const db = getDb()
  const rows = await db.select().from(rationStock).orderBy(asc(rationStock.id)).offset(page.skip).limit(page.limit)
  const [total] = await db.select({ total: count() }).from(rationStock)
  return [rows.map(stockJson), Number(total?.total ?? 0)] as const
}

export async function getStock(id: number) {
  const [row] = await getDb().select().from(rationStock).where(eq(rationStock.id, id)).limit(1)
  if (!row) throw new DomainError('not_found', 'Ração não encontrada')
  return stockJson(row)
}

export async function createStock(input: StockInput, actor: Actor, meta: RequestMeta) {
  try {
    return await getDb().transaction(async (tx) => {
      const db = tx as unknown as Database
      const [row] = await db.insert(rationStock).values({ ...input, createdBy: actor.id }).returning()
      if (!row) throw new DomainError('business', 'Não foi possível criar a ração')
      await recordChange(db, 'CREATE', 'RationStock', row.id, actor, meta, ['name', 'description', 'unit', 'stock'])
      return stockJson(row)
    })
  } catch (error) {
    if (isUniqueViolation(error)) throw new DomainError('conflict', 'Já existe uma ração com esse nome')
    throw error
  }
}

export async function updateStock(input: StockInput & { id: number }, actor: Actor, meta: RequestMeta) {
  try {
    return await getDb().transaction(async (tx) => {
      const db = tx as unknown as Database
      const [current] = await db.select().from(rationStock).where(eq(rationStock.id, input.id)).for('update').limit(1)
      if (!current) throw new DomainError('not_found', 'Ração não encontrada')
      const [row] = await db
        .update(rationStock)
        .set({ name: input.name, description: input.description, unit: input.unit, stock: input.stock })
        .where(eq(rationStock.id, input.id))
        .returning()
      if (!row) throw new DomainError('not_found', 'Ração não encontrada')
      await recordChange(db, 'UPDATE', 'RationStock', row.id, actor, meta, ['name', 'description', 'unit', 'stock'])
      return stockJson(row)
    })
  } catch (error) {
    if (isUniqueViolation(error)) throw new DomainError('conflict', 'Já existe uma ração com esse nome')
    throw error
  }
}

export async function updateStockMetadata(input: StockMetadata, actor: Actor, meta: RequestMeta) {
  try {
    return await getDb().transaction(async (tx) => {
      const db = tx as unknown as Database
      const [current] = await db.select().from(rationStock).where(eq(rationStock.id, input.id)).for('update').limit(1)
      if (!current) throw new DomainError('not_found', 'Ração não encontrada')
      const [row] = await db
        .update(rationStock)
        .set({ name: input.name, description: input.description })
        .where(eq(rationStock.id, input.id))
        .returning()
      if (!row) throw new DomainError('not_found', 'Ração não encontrada')
      await recordChange(db, 'UPDATE', 'RationStock', row.id, actor, meta, ['name', 'description'])
      return stockJson(row)
    })
  } catch (error) {
    if (isUniqueViolation(error)) throw new DomainError('conflict', 'Já existe uma ração com esse nome')
    throw error
  }
}

export async function deleteStock(id: number, actor: Actor, meta: RequestMeta) {
  await getDb().transaction(async (tx) => {
    const db = tx as unknown as Database
    const [current] = await db.select().from(rationStock).where(eq(rationStock.id, id)).for('update').limit(1)
    if (!current) throw new DomainError('not_found', 'Ração não encontrada')
    const [input] = await db.select({ id: rationInput.id }).from(rationInput).where(eq(rationInput.rationStockId, id)).limit(1)
    const [movement] = await db.select({ id: distribution.id }).from(distribution).where(eq(distribution.rationId, id)).limit(1)
    if (input || movement) throw new DomainError('conflict', 'Ração possui movimentações vinculadas')
    await recordChange(db, 'DELETE', 'RationStock', id, actor, meta, [])
    await db.delete(rationStock).where(eq(rationStock.id, id))
  })
}
