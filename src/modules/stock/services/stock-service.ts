import { and, asc, eq, inArray } from 'drizzle-orm'
import type { Database } from '@/shared/lib/db/client'
import { beneficiary, rationStock } from '@/shared/lib/db/schema'
import { DomainError } from '@/shared/lib/errors'

export async function adjustStock(db: Database, deltas: Map<number, number>): Promise<void> {
  const ids = [...deltas.keys()].sort((left, right) => left - right)
  if (ids.length === 0) return
  const rows = await db
    .select()
    .from(rationStock)
    .where(inArray(rationStock.id, ids))
    .orderBy(asc(rationStock.id))
    .for('update')
  if (rows.length !== ids.length) throw new DomainError('not_found', 'Ração não encontrada')
  for (const row of rows) {
    const next = Number(row.stock) + (deltas.get(row.id) ?? 0)
    if (next < 0) throw new DomainError('business', 'Estoque insuficiente')
  }
  for (const row of rows) {
    const next = Number(row.stock) + (deltas.get(row.id) ?? 0)
    await db.update(rationStock).set({ stock: next }).where(eq(rationStock.id, row.id))
  }
}

export async function requireBeneficiary(db: Database, beneficiaryId: number): Promise<void> {
  const rows = await db
    .select({ id: beneficiary.id })
    .from(beneficiary)
    .where(and(eq(beneficiary.id, beneficiaryId), eq(beneficiary.old, false)))
    .for('update')
    .limit(1)
  if (!rows[0]) throw new DomainError('not_found', 'Beneficiário não encontrado')
}
