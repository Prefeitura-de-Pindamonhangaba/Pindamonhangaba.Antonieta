import { asc, count, eq } from 'drizzle-orm'
import { recordChange } from '@/modules/audit/services/audit-service'
import { adjustStock } from '@/modules/stock/services/stock-service'
import { getDb, type Database } from '@/shared/lib/db/client'
import { rationInput } from '@/shared/lib/db/schema'
import { DomainError } from '@/shared/lib/errors'
import type { Actor, Page, RequestMeta } from '@/shared/types'

export type InputRecord = {
  ration_stock_id: number
  amount: number
  date: string
  description: string
}

type InputRow = typeof rationInput.$inferSelect

export function inputJson(row: InputRow) {
  return {
    id: row.id,
    ration_stock_id: row.rationStockId,
    amount: Number(row.amount),
    date: normalizeDate(row.date),
    description: row.description,
    created_by: row.createdBy,
    updated_by: row.updatedBy,
  }
}

export async function listInputs(page: Page, stockId?: number) {
  const where = stockId == null ? undefined : eq(rationInput.rationStockId, stockId)
  const db = getDb()
  const rows = await db.select().from(rationInput).where(where).orderBy(asc(rationInput.id)).offset(page.skip).limit(page.limit)
  const [total] = await db.select({ total: count() }).from(rationInput).where(where)
  return [rows.map(inputJson), Number(total?.total ?? 0)] as const
}

export async function getInput(id: number) {
  const [row] = await getDb().select().from(rationInput).where(eq(rationInput.id, id)).limit(1)
  if (!row) throw new DomainError('not_found', 'Entrada não encontrada')
  return inputJson(row)
}

export async function createInput(
  input: InputRecord,
  actor: Actor,
  meta: RequestMeta,
  audit: typeof recordChange = recordChange,
) {
  return getDb().transaction(async (tx) => {
    const db = tx as unknown as Database
    await adjustStock(db, new Map([[input.ration_stock_id, input.amount]]))
    const [row] = await db
      .insert(rationInput)
      .values({
        rationStockId: input.ration_stock_id,
        amount: input.amount,
        date: input.date,
        description: input.description,
        createdBy: actor.id,
      })
      .returning()
    if (!row) throw new DomainError('business', 'Não foi possível registrar a entrada')
    await audit(db, 'CREATE', 'RationInput', row.id, actor, meta, ['ration_stock_id', 'amount', 'date', 'description'])
    return inputJson(row)
  })
}

export async function updateInput(input: InputRecord & { id: number }, actor: Actor, meta: RequestMeta) {
  return getDb().transaction(async (tx) => {
    const db = tx as unknown as Database
    const [current] = await db.select().from(rationInput).where(eq(rationInput.id, input.id)).for('update').limit(1)
    if (!current) throw new DomainError('not_found', 'Entrada não encontrada')
    const deltas = new Map<number, number>([[current.rationStockId, -Number(current.amount)]])
    deltas.set(input.ration_stock_id, (deltas.get(input.ration_stock_id) ?? 0) + input.amount)
    await adjustStock(db, deltas)
    const [row] = await db
      .update(rationInput)
      .set({
        rationStockId: input.ration_stock_id,
        amount: input.amount,
        date: input.date,
        description: input.description,
      })
      .where(eq(rationInput.id, input.id))
      .returning()
    if (!row) throw new DomainError('not_found', 'Entrada não encontrada')
    await recordChange(db, 'UPDATE', 'RationInput', row.id, actor, meta, ['ration_stock_id', 'amount', 'date', 'description'])
    return inputJson(row)
  })
}

export async function deleteInput(id: number, actor: Actor, meta: RequestMeta) {
  await getDb().transaction(async (tx) => {
    const db = tx as unknown as Database
    const [current] = await db.select().from(rationInput).where(eq(rationInput.id, id)).for('update').limit(1)
    if (!current) throw new DomainError('not_found', 'Entrada não encontrada')
    await adjustStock(db, new Map([[current.rationStockId, -Number(current.amount)]]))
    await recordChange(db, 'DELETE', 'RationInput', id, actor, meta, [])
    await db.delete(rationInput).where(eq(rationInput.id, id))
  })
}

function normalizeDate(value: string): string {
  return value.replace('T', ' ').replace(/\.\d+/, '').replace(/Z$/, '').slice(0, 19)
}
