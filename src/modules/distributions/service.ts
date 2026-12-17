import { and, asc, count, eq, type SQL } from 'drizzle-orm'
import { recordChange } from '@/modules/audit/services/audit-service'
import { adjustStock, requireBeneficiary } from '@/modules/stock/services/stock-service'
import { getDb, type Database } from '@/shared/lib/db/client'
import { distribution } from '@/shared/lib/db/schema'
import { DomainError } from '@/shared/lib/errors'
import type { Actor, Page, RequestMeta } from '@/shared/types'

export type DistributionInput = {
  ration_id: number
  beneficiary_id: number
  amount: number
  date: string
  observations?: string | null
}

type DistributionRow = typeof distribution.$inferSelect

export function distributionJson(row: DistributionRow) {
  return {
    id: row.id,
    ration_id: row.rationId,
    beneficiary_id: row.beneficiaryId,
    amount: Number(row.amount),
    date: row.date.replace('T', ' ').replace(/\.\d+/, '').replace(/Z$/, '').slice(0, 19),
    observations: row.observations,
    old: row.old,
    created_by: row.createdBy,
    updated_by: row.updatedBy,
  }
}

function canSeeOld(actor: Actor): boolean {
  return actor.role === 'gestor' || actor.role === 'administrador'
}

export async function listDistributions(
  actor: Actor,
  page: Page,
  options: { includeOld?: boolean; beneficiaryId?: number },
) {
  const filters: SQL[] = []
  if (!(options.includeOld && canSeeOld(actor))) filters.push(eq(distribution.old, false))
  if (options.beneficiaryId != null) filters.push(eq(distribution.beneficiaryId, options.beneficiaryId))
  const where = and(...filters)
  const db = getDb()
  const rows = await db.select().from(distribution).where(where).orderBy(asc(distribution.id)).offset(page.skip).limit(page.limit)
  const [total] = await db.select({ total: count() }).from(distribution).where(where)
  return [rows.map(distributionJson), Number(total?.total ?? 0)] as const
}

export async function getDistribution(id: number) {
  const [row] = await getDb()
    .select()
    .from(distribution)
    .where(and(eq(distribution.id, id), eq(distribution.old, false)))
    .limit(1)
  if (!row) throw new DomainError('not_found', 'Distribuição não encontrada')
  return distributionJson(row)
}

export async function createDistribution(input: DistributionInput, actor: Actor, meta: RequestMeta) {
  return getDb().transaction(async (tx) => {
    const db = tx as unknown as Database
    await requireBeneficiary(db, input.beneficiary_id)
    await adjustStock(db, new Map([[input.ration_id, -input.amount]]))
    const [row] = await db
      .insert(distribution)
      .values({
        rationId: input.ration_id,
        beneficiaryId: input.beneficiary_id,
        amount: input.amount,
        date: input.date,
        observations: input.observations ?? null,
        createdBy: actor.id,
      })
      .returning()
    if (!row) throw new DomainError('business', 'Não foi possível registrar a distribuição')
    await recordChange(db, 'CREATE', 'Distribution', row.id, actor, meta, ['ration_id', 'beneficiary_id', 'amount', 'date', 'observations'])
    return distributionJson(row)
  })
}

export async function updateDistribution(input: DistributionInput & { id: number }, actor: Actor, meta: RequestMeta) {
  return getDb().transaction(async (tx) => {
    const db = tx as unknown as Database
    const [current] = await db
      .select()
      .from(distribution)
      .where(and(eq(distribution.id, input.id), eq(distribution.old, false)))
      .for('update')
      .limit(1)
    if (!current) throw new DomainError('not_found', 'Distribuição não encontrada')
    await requireBeneficiary(db, input.beneficiary_id)
    const deltas = new Map<number, number>([[current.rationId, Number(current.amount)]])
    deltas.set(input.ration_id, (deltas.get(input.ration_id) ?? 0) - input.amount)
    await adjustStock(db, deltas)
    const [row] = await db
      .update(distribution)
      .set({
        rationId: input.ration_id,
        beneficiaryId: input.beneficiary_id,
        amount: input.amount,
        date: input.date,
        observations: input.observations ?? null,
      })
      .where(eq(distribution.id, input.id))
      .returning()
    if (!row) throw new DomainError('not_found', 'Distribuição não encontrada')
    await recordChange(db, 'UPDATE', 'Distribution', row.id, actor, meta, ['ration_id', 'beneficiary_id', 'amount', 'date', 'observations'])
    return distributionJson(row)
  })
}

export async function deleteDistribution(id: number, actor: Actor, meta: RequestMeta) {
  await getDb().transaction(async (tx) => {
    const db = tx as unknown as Database
    const [current] = await db
      .select()
      .from(distribution)
      .where(and(eq(distribution.id, id), eq(distribution.old, false)))
      .for('update')
      .limit(1)
    if (!current) throw new DomainError('not_found', 'Distribuição não encontrada')
    await adjustStock(db, new Map([[current.rationId, Number(current.amount)]]))
    await recordChange(db, 'DELETE', 'Distribution', id, actor, meta, [])
    await db.delete(distribution).where(eq(distribution.id, id))
  })
}

