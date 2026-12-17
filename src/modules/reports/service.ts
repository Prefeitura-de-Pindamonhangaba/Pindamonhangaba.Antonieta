import { and, asc, desc, eq, sql, type SQL } from 'drizzle-orm'
import { getDb } from '@/shared/lib/db/client'
import { distribution, rationStock } from '@/shared/lib/db/schema'
import { DomainError } from '@/shared/lib/errors'

const MAX_RANGE_DAYS = 3650

export type ReportFilters = {
  year?: number
  month?: number
  rationId?: number
  beneficiaryId?: number
  startDate?: string
  endDate?: string
}

type VolumeRow = {
  year: number
  month: number
  rationId: number
  rationName: string
  unit: string
  totalVolume: number
  distributionCount: number
}

export async function distributionVolumeByMonth(filters: ReportFilters) {
  const applied = resolveFilters(filters)
  const yearOf = sql<number>`extract(year from ${distribution.date})`
  const monthOf = sql<number>`extract(month from ${distribution.date})`
  const rows = await getDb()
    .select({
      year: yearOf,
      month: monthOf,
      rationId: distribution.rationId,
      rationName: rationStock.name,
      unit: rationStock.unit,
      totalVolume: sql<number>`sum(${distribution.amount})`,
      distributionCount: sql<number>`count(${distribution.id})`,
    })
    .from(distribution)
    .innerJoin(rationStock, eq(distribution.rationId, rationStock.id))
    .where(and(eq(distribution.old, false), ...applied.conditions))
    .groupBy(yearOf, monthOf, distribution.rationId, rationStock.name, rationStock.unit)
    .orderBy(desc(yearOf), desc(monthOf), asc(rationStock.name))

  return buildVolume(rows.map(normalizeVolume), applied.filters)
}

export async function distributionSummaryByRation(filters: Omit<ReportFilters, 'rationId' | 'beneficiaryId'>) {
  const applied = resolveFilters(filters)
  const rows = await getDb()
    .select({
      rationId: distribution.rationId,
      rationName: rationStock.name,
      unit: rationStock.unit,
      totalVolume: sql<number>`sum(${distribution.amount})`.as('total_volume'),
      distributionCount: sql<number>`count(${distribution.id})`.as('distribution_count'),
      uniqueBeneficiaries: sql<number>`count(distinct ${distribution.beneficiaryId})`.as('unique_beneficiaries'),
    })
    .from(distribution)
    .innerJoin(rationStock, eq(distribution.rationId, rationStock.id))
    .where(and(eq(distribution.old, false), ...applied.conditions))
    .groupBy(distribution.rationId, rationStock.name, rationStock.unit)
    .orderBy(desc(sql`sum(${distribution.amount})`))

  const data = rows.map((row) => ({
    ration_id: row.rationId,
    ration_name: row.rationName,
    unit: row.unit,
    total_volume: Number(row.totalVolume ?? 0),
    distribution_count: Number(row.distributionCount ?? 0),
    unique_beneficiaries: Number(row.uniqueBeneficiaries ?? 0),
  }))
  const totals = emptyTotals()
  for (const row of data) {
    totals.volume += row.total_volume
    totals.distributions += row.distribution_count
    addUnit(totals.byUnit, row.unit, row.total_volume, row.distribution_count)
  }
  return {
    filters_applied: {
      year: applied.filters.year ?? null,
      month: applied.filters.month ?? null,
      start_date: applied.filters.startDate ?? null,
      end_date: applied.filters.endDate ?? null,
    },
    summary: {
      total_volume: totals.volume,
      total_distributions: totals.distributions,
      unique_rations: data.length,
      totals_by_unit: totals.byUnit,
    },
    data,
  }
}

function normalizeVolume(row: VolumeRow): VolumeRow {
  return { ...row, year: Number(row.year), month: Number(row.month), totalVolume: Number(row.totalVolume ?? 0), distributionCount: Number(row.distributionCount ?? 0) }
}

function buildVolume(rows: VolumeRow[], filters: ResolvedFilters['filters']) {
  const months = new Map<string, {
    year: number
    month: number
    month_year: string
    rations: Array<{ ration_id: number; ration_name: string; unit: string; volume: number; distribution_count: number }>
    total_volume_month: number
    total_distributions_month: number
    totals_by_unit_month: Record<string, { volume: number; distributions: number }>
  }>()
  const totals = emptyTotals()
  for (const row of rows) {
    const key = `${String(row.year).padStart(4, '0')}-${String(row.month).padStart(2, '0')}`
    const bucket = months.get(key) ?? {
      year: row.year,
      month: row.month,
      month_year: key,
      rations: [],
      total_volume_month: 0,
      total_distributions_month: 0,
      totals_by_unit_month: {},
    }
    bucket.rations.push({
      ration_id: row.rationId,
      ration_name: row.rationName,
      unit: row.unit,
      volume: row.totalVolume,
      distribution_count: row.distributionCount,
    })
    bucket.total_volume_month += row.totalVolume
    bucket.total_distributions_month += row.distributionCount
    addUnit(bucket.totals_by_unit_month, row.unit, row.totalVolume, row.distributionCount)
    months.set(key, bucket)
    totals.volume += row.totalVolume
    totals.distributions += row.distributionCount
    addUnit(totals.byUnit, row.unit, row.totalVolume, row.distributionCount)
  }
  return {
    filters_applied: {
      year: filters.year ?? null,
      month: filters.month ?? null,
      ration_id: filters.rationId ?? null,
      start_date: filters.startDate ?? null,
      end_date: filters.endDate ?? null,
      beneficiary_id: filters.beneficiaryId ?? null,
    },
    summary: {
      total_volume: totals.volume,
      total_distributions: totals.distributions,
      periods_count: months.size,
      totals_by_unit: totals.byUnit,
    },
    data: [...months.values()],
  }
}

type ResolvedFilters = ReturnType<typeof resolveFilters>

function resolveFilters(filters: ReportFilters) {
  const hasRange = filters.startDate != null || filters.endDate != null
  const hasPeriod = filters.year != null || filters.month != null
  if (hasRange && hasPeriod) throw new DomainError('business', 'Informe start_date/end_date ou year/month, não ambos')
  const conditions: SQL[] = []
  let year = filters.year
  if (hasRange) {
    const start = filters.startDate ? parseDay(filters.startDate, 'start_date') : undefined
    const end = filters.endDate ? parseDay(filters.endDate, 'end_date') : undefined
    if (start && end) {
      const days = (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000
      if (days < 0) throw new DomainError('business', 'A data inicial não pode ser posterior à data final')
      if (days > MAX_RANGE_DAYS) throw new DomainError('business', 'O intervalo máximo do relatório é de 10 anos')
    }
    if (start) conditions.push(sql`${distribution.date} >= ${`${start} 00:00:00`}`)
    if (end) conditions.push(sql`${distribution.date} < ${`${addDay(end)} 00:00:00`}`)
  } else {
    if (filters.month != null && (filters.month < 1 || filters.month > 12)) {
      throw new DomainError('business', 'Mês deve estar entre 1 e 12')
    }
    if (filters.month != null && year == null) year = new Date().getFullYear()
    if (year != null) conditions.push(sql`extract(year from ${distribution.date}) = ${year}`)
    if (filters.month != null) conditions.push(sql`extract(month from ${distribution.date}) = ${filters.month}`)
  }
  if (filters.rationId != null) conditions.push(eq(distribution.rationId, filters.rationId))
  if (filters.beneficiaryId != null) conditions.push(eq(distribution.beneficiaryId, filters.beneficiaryId))
  return { conditions, filters: { ...filters, year } }
}

function parseDay(value: string, field: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new DomainError('business', `Formato de data inválido para ${field}: ${value}. Use 'YYYY-MM-DD'`)
  }
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== (month ?? 1) - 1 || date.getUTCDate() !== day) {
    throw new DomainError('business', `Formato de data inválido para ${field}: ${value}. Use 'YYYY-MM-DD'`)
  }
  return value
}

function addDay(value: string): string {
  const date = new Date(`${value}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

function emptyTotals() {
  return { volume: 0, distributions: 0, byUnit: {} as Record<string, { volume: number; distributions: number }> }
}

function addUnit(bucket: Record<string, { volume: number; distributions: number }>, unit: string, volume: number, distributions: number) {
  const current = bucket[unit] ?? { volume: 0, distributions: 0 }
  current.volume += volume
  current.distributions += distributions
  bucket[unit] = current
}
