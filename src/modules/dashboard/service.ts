import { and, eq, sql } from 'drizzle-orm'
import { getDb } from '@/shared/lib/db/client'
import { beneficiary, distribution, rationInput, rationStock } from '@/shared/lib/db/schema'

export async function totalInputsMonth() {
  const now = new Date()
  const month = now.getMonth() + 1
  const year = now.getFullYear()
  const [row] = await getDb()
    .select({ total: sql<number>`coalesce(sum(${rationInput.amount}), 0)` })
    .from(rationInput)
    .where(and(sql`extract(month from ${rationInput.date}) = ${month}`, sql`extract(year from ${rationInput.date}) = ${year}`))
  return { total_amount: Number(row?.total ?? 0), month, year }
}

export async function totalDistributionsMonth() {
  const now = new Date()
  const month = now.getMonth() + 1
  const year = now.getFullYear()
  const [row] = await getDb()
    .select({ total: sql<number>`coalesce(sum(${distribution.amount}), 0)` })
    .from(distribution)
    .where(and(
      eq(distribution.old, false),
      sql`extract(month from ${distribution.date}) = ${month}`,
      sql`extract(year from ${distribution.date}) = ${year}`,
    ))
  return { total_amount: Number(row?.total ?? 0), month, year }
}

export async function currentTotalStock() {
  const [row] = await getDb().select({ total: sql<number>`coalesce(sum(${rationStock.stock}), 0)` }).from(rationStock)
  return { current_stock: Number(row?.total ?? 0), last_updated: new Date().toISOString() }
}

export async function beneficiariesDashboard(skip: number, limit: number) {
  const now = new Date()
  const month = now.getMonth() + 1
  const year = now.getFullYear()
  const db = getDb()
  const [total] = await db.select({ total: sql<number>`count(*)` }).from(beneficiary).where(eq(beneficiary.old, false))
  const rows = await db.select().from(beneficiary).where(eq(beneficiary.old, false)).offset(skip).limit(limit)
  const data = []
  for (const person of rows) {
    const [received] = await db
      .select({ total: sql<number>`coalesce(sum(${distribution.amount}), 0)` })
      .from(distribution)
      .where(and(
        eq(distribution.old, false),
        eq(distribution.beneficiaryId, person.id),
        sql`extract(month from ${distribution.date}) = ${month}`,
        sql`extract(year from ${distribution.date}) = ${year}`,
      ))
    data.push({ id: person.id, nome: person.name, recebido_mes: Number(received?.total ?? 0) })
  }
  return [data, Number(total?.total ?? 0)] as const
}
