export interface ReportFilterValues {
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD
  rationId: number | null
}

export const MAX_REPORT_RANGE_DAYS = 3650

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function defaultReportFilters(now: Date = new Date()): ReportFilterValues {
  return {
    startDate: `${now.getFullYear()}-01-01`,
    endDate: toIsoDate(now),
    rationId: null,
  }
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function utcDay(value: string): number {
  const [year, month, day] = value.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

export function daysBetween(startIso: string, endIso: string): number {
  return Math.round((utcDay(endIso) - utcDay(startIso)) / 86_400_000)
}

export function validateReportFilters(filters: ReportFilterValues): string | null {
  if (!filters.startDate) return 'Informe o período inicial'
  if (!filters.endDate) return 'Informe o período final'
  if (!isValidIsoDate(filters.startDate) || !isValidIsoDate(filters.endDate)) {
    return 'Informe datas válidas'
  }
  if (filters.startDate > filters.endDate) {
    return 'A data inicial não pode ser posterior à data final'
  }
  if (daysBetween(filters.startDate, filters.endDate) > MAX_REPORT_RANGE_DAYS) {
    return 'O intervalo máximo do relatório é de 10 anos'
  }
  return null
}

export function formatIsoToBr(value: string): string {
  if (!isValidIsoDate(value)) return value
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

export function formatMonthLabel(month: number, year: number): string {
  return `${pad(month)}/${year}`
}

export function formatVolume(value: number): string {
  return Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function buildReportQuery(params: {
  startDate?: string
  endDate?: string
  rationId?: number | null
}): string {
  const query = new URLSearchParams()
  if (params.startDate) query.set('start_date', params.startDate)
  if (params.endDate) query.set('end_date', params.endDate)
  if (params.rationId !== null && params.rationId !== undefined) query.set('ration_id', String(params.rationId))
  return query.toString()
}
