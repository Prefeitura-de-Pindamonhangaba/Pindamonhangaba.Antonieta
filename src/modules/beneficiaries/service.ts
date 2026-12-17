import { and, asc, count, eq, sql, type SQL } from 'drizzle-orm'
import { getDb, type Database } from '@/shared/lib/db/client'
import { beneficiary, distribution } from '@/shared/lib/db/schema'
import { DomainError } from '@/shared/lib/errors'
import type { Actor, Page, RequestMeta } from '@/shared/types'
import { recordChange } from '@/modules/audit/services/audit-service'

export type BeneficiaryInput = {
  name: string
  document: string
  contact: string
  street: string
  neighborhood: string
  number?: string | null
  complement?: string | null
  city?: string
  state?: string
  zip_code?: string | null
  mother_name?: string | null
  birth_date?: string | null
  qtd_dogs?: number
  qtd_castred_dogs?: number
  qtd_cats?: number
  qtd_castred_cats?: number
  government_benefit?: boolean
  receives_basic_basket?: boolean
  receives_bpc_loas?: boolean
  cadunico_code?: string | null
  income_range?: string | null
  how_did_you_hear?: string | null
  observations?: string | null
}

function valuesOf(input: BeneficiaryInput, actorId?: number) {
  return {
    name: input.name,
    document: input.document,
    contact: input.contact,
    street: input.street,
    neighborhood: input.neighborhood,
    number: input.number ?? null,
    complement: input.complement ?? null,
    city: input.city ?? 'Pindamonhangaba',
    state: input.state ?? 'SP',
    zipCode: input.zip_code ?? null,
    motherName: input.mother_name ?? null,
    birthDate: input.birth_date ?? null,
    qtdDogs: input.qtd_dogs ?? 0,
    qtdCastredDogs: input.qtd_castred_dogs ?? 0,
    qtdCats: input.qtd_cats ?? 0,
    qtdCastredCats: input.qtd_castred_cats ?? 0,
    governmentBenefit: input.government_benefit ?? false,
    receivesBasicBasket: input.receives_basic_basket ?? false,
    receivesBpcLoas: input.receives_bpc_loas ?? false,
    cadunicoCode: input.cadunico_code ?? null,
    incomeRange: input.income_range ?? null,
    howDidYouHear: input.how_did_you_hear ?? null,
    observations: input.observations ?? null,
    ...(actorId == null ? {} : { createdBy: actorId }),
  }
}

type BeneficiaryRow = typeof beneficiary.$inferSelect

export function beneficiaryJson(row: BeneficiaryRow) {
  return {
    id: row.id,
    name: row.name,
    document: row.document,
    street: row.street,
    number: row.number,
    neighborhood: row.neighborhood,
    city: row.city,
    state: row.state,
    zip_code: row.zipCode,
    complement: row.complement,
    contact: row.contact,
    mother_name: row.motherName,
    birth_date: row.birthDate,
    qtd_dogs: row.qtdDogs,
    qtd_castred_dogs: row.qtdCastredDogs,
    qtd_cats: row.qtdCats,
    qtd_castred_cats: row.qtdCastredCats,
    government_benefit: row.governmentBenefit,
    receives_basic_basket: row.receivesBasicBasket,
    receives_bpc_loas: row.receivesBpcLoas,
    cadunico_code: row.cadunicoCode,
    income_range: row.incomeRange,
    how_did_you_hear: row.howDidYouHear,
    observations: row.observations,
    old: row.old,
    created_by: row.createdBy,
    updated_by: row.updatedBy,
  }
}

function canSeeOld(actor: Actor): boolean {
  return actor.role === 'gestor' || actor.role === 'administrador'
}

export async function listBeneficiaries(
  actor: Actor,
  page: Page,
  options: { includeOld?: boolean; neighborhood?: string; street?: string },
) {
  const filters: SQL[] = []
  if (!(options.includeOld && canSeeOld(actor))) filters.push(eq(beneficiary.old, false))
  if (options.neighborhood) filters.push(sql`${beneficiary.neighborhood} ilike ${contains(options.neighborhood)}`)
  if (options.street) filters.push(sql`${beneficiary.street} ilike ${contains(options.street)}`)
  const where = filters.length > 0 ? and(...filters) : undefined
  const db = getDb()
  const rows = await db.select().from(beneficiary).where(where).orderBy(asc(beneficiary.id)).offset(page.skip).limit(page.limit)
  const [total] = await db.select({ total: count() }).from(beneficiary).where(where)
  return [rows.map(beneficiaryJson), Number(total?.total ?? 0)] as const
}

export async function getBeneficiary(id: number) {
  const [row] = await getDb().select().from(beneficiary).where(and(eq(beneficiary.id, id), eq(beneficiary.old, false))).limit(1)
  if (!row) throw new DomainError('not_found', 'Beneficiário não encontrado')
  return beneficiaryJson(row)
}

export async function createBeneficiary(input: BeneficiaryInput, actor: Actor, meta: RequestMeta) {
  return getDb().transaction(async (tx) => {
    const db = tx as unknown as Database
    const [row] = await db.insert(beneficiary).values(valuesOf(input, actor.id)).returning()
    if (!row) throw new DomainError('business', 'Não foi possível criar o beneficiário')
    await recordChange(db, 'CREATE', 'Beneficiary', row.id, actor, meta, Object.keys(input))
    return beneficiaryJson(row)
  })
}

export async function updateBeneficiary(input: BeneficiaryInput & { id: number }, actor: Actor, meta: RequestMeta) {
  return getDb().transaction(async (tx) => {
    const db = tx as unknown as Database
    const [current] = await db
      .select()
      .from(beneficiary)
      .where(and(eq(beneficiary.id, input.id), eq(beneficiary.old, false)))
      .for('update')
      .limit(1)
    if (!current) throw new DomainError('not_found', 'Beneficiário não encontrado')
    const [row] = await db.update(beneficiary).set(valuesOf(input)).where(eq(beneficiary.id, input.id)).returning()
    if (!row) throw new DomainError('not_found', 'Beneficiário não encontrado')
    await recordChange(db, 'UPDATE', 'Beneficiary', row.id, actor, meta, Object.keys(input))
    return beneficiaryJson(row)
  })
}

export async function deleteBeneficiary(id: number, actor: Actor, meta: RequestMeta) {
  await getDb().transaction(async (tx) => {
    const db = tx as unknown as Database
    const [current] = await db
      .select()
      .from(beneficiary)
      .where(and(eq(beneficiary.id, id), eq(beneficiary.old, false)))
      .for('update')
      .limit(1)
    if (!current) throw new DomainError('not_found', 'Beneficiário não encontrado')
    const [linked] = await db.select({ id: distribution.id }).from(distribution).where(eq(distribution.beneficiaryId, id)).limit(1)
    if (linked) throw new DomainError('conflict', 'Beneficiário possui distribuições vinculadas')
    await recordChange(db, 'DELETE', 'Beneficiary', id, actor, meta, [])
    await db.delete(beneficiary).where(eq(beneficiary.id, id))
  })
}

function contains(value: string): string {
  return `%${value.replace(/[\\%_]/g, (char) => `\\${char}`)}%`
}
