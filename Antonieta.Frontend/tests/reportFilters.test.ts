import { beforeEach, describe, expect, it } from 'vitest'
import {
  buildReportQuery,
  daysBetween,
  defaultReportFilters,
  formatIsoToBr,
  MAX_REPORT_RANGE_DAYS,
  validateReportFilters,
} from '../utils/reportFilters'

describe('report filter helpers', () => {
  it('defaults the report period to January 1st of the current year through today', () => {
    const now = new Date(2026, 11, 14)
    expect(defaultReportFilters(now)).toEqual({
      startDate: '2026-01-01',
      endDate: '2026-12-14',
      rationId: null,
    })
  })

  it('validates required, real, ordered and bounded dates', () => {
    const base = { startDate: '2026-01-01', endDate: '2026-12-31', rationId: null }
    expect(validateReportFilters(base)).toBeNull()
    expect(validateReportFilters({ ...base, startDate: '' })).toBe('Informe o período inicial')
    expect(validateReportFilters({ ...base, endDate: '' })).toBe('Informe o período final')
    expect(validateReportFilters({ ...base, startDate: '2026-02-30' })).toBe('Informe datas válidas')
    expect(validateReportFilters({ ...base, startDate: '2026-12-31', endDate: '2026-01-01' }))
      .toBe('A data inicial não pode ser posterior à data final')
    expect(validateReportFilters({ ...base, startDate: '2010-01-01', endDate: '2026-01-01' }))
      .toBe('O intervalo máximo do relatório é de 10 anos')
  })

  it('measures inclusive day ranges and formats dates for pt-BR', () => {
    expect(daysBetween('2026-01-01', '2026-01-31')).toBe(30)
    expect(formatIsoToBr('2026-12-14')).toBe('14/12/2026')
    expect(MAX_REPORT_RANGE_DAYS).toBe(3650)
  })

  it('builds the query string only with the provided filters', () => {
    expect(buildReportQuery({ startDate: '2026-01-01', endDate: '2026-12-31', rationId: null }))
      .toBe('start_date=2026-01-01&end_date=2026-12-31')
    expect(buildReportQuery({ startDate: '2026-01-01', endDate: '2026-12-31', rationId: 2 }))
      .toBe('start_date=2026-01-01&end_date=2026-12-31&ration_id=2')
  })
})
