'use client'

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { Field, Notice, PageHeader } from '@/shared/components/ui'
import { IconFileSpreadsheet, IconFileText, IconFileTypePdf, IconFilter, IconRefresh } from '@/shared/components/icons'
import { api, messageOf } from '@/shared/lib/client-api'
import { MonthlyVolumeChart, RationShareChart } from './report-charts'
import type { ReportMonth, VolumeReport } from './report-types'

type RationOption = { id: number; name: string }

type FilterValues = { startDate: string; endDate: string; rationId: number | null }
type ExportFormat = 'csv' | 'xlsx' | 'pdf'

const MAX_REPORT_RANGE_DAYS = 3650
const PAGE_NOTE = 'Registros antigos (migrados) não são considerados.'

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function defaultFilters(): FilterValues {
  const now = new Date()
  return { startDate: `${now.getFullYear()}-01-01`, endDate: toIsoDate(now), rationId: null }
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function daysBetween(startIso: string, endIso: string): number {
  const toUtc = (value: string) => {
    const [year, month, day] = value.split('-').map(Number)
    return Date.UTC(year, month - 1, day)
  }
  return Math.round((toUtc(endIso) - toUtc(startIso)) / 86_400_000)
}

function validateFilters(filters: FilterValues): string | null {
  if (!filters.startDate) return 'Informe o período inicial'
  if (!filters.endDate) return 'Informe o período final'
  if (!isValidIsoDate(filters.startDate) || !isValidIsoDate(filters.endDate)) return 'Informe datas válidas'
  if (filters.startDate > filters.endDate) return 'A data inicial não pode ser posterior à data final'
  if (daysBetween(filters.startDate, filters.endDate) > MAX_REPORT_RANGE_DAYS) return 'O intervalo máximo do relatório é de 10 anos'
  return null
}

function formatIsoToBr(value: string): string {
  if (!isValidIsoDate(value)) return value
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

function formatVolume(value: number): string {
  return Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function monthLabel(month: ReportMonth): string {
  return `${pad(month.month)}/${month.year}`
}

function buildQuery(filters: FilterValues): string {
  const params = new URLSearchParams()
  if (filters.startDate) params.set('start_date', filters.startDate)
  if (filters.endDate) params.set('end_date', filters.endDate)
  if (filters.rationId !== null) params.set('ration_id', String(filters.rationId))
  return params.toString()
}

export function ReportsView() {
  const [rations, setRations] = useState<RationOption[]>([])
  const [filters, setFilters] = useState<FilterValues>(defaultFilters)
  const [appliedFilters, setAppliedFilters] = useState<FilterValues>(defaultFilters)
  const [report, setReport] = useState<VolumeReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState<ExportFormat | null>(null)
  const [formError, setFormError] = useState('')
  const [pageError, setPageError] = useState('')

  const rationNameById = useMemo(() => new Map(rations.map(ration => [ration.id, ration.name])), [rations])

  const loadReport = useCallback(async (values: FilterValues) => {
    setLoading(true)
    setPageError('')
    try {
      const result = await api<VolumeReport>(`/reports/distribution-volume-by-month?${buildQuery(values)}`)
      setReport(result)
      setAppliedFilters({ ...values })
    } catch (cause) {
      setPageError(messageOf(cause))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    api<[RationOption[], number]>('/ration-stock').then((page) => setRations(page[0])).catch(() => undefined)
    void loadReport(defaultFilters())
  }, [loadReport])

  const unitTotals = useMemo(
    () => Object.entries(report?.summary.totals_by_unit ?? {}).map(([unit, totals]) => ({ unit, ...totals })),
    [report],
  )

  const monthRows = useMemo(() => (report?.data ?? []).map((month) => ({
    key: month.month_year,
    label: monthLabel(month),
    rations: month.rations ?? [],
    subtotals: Object.entries(month.totals_by_unit_month ?? {}).map(([unit, totals]) => ({ unit, ...totals })),
  })), [report])

  const periodLabel = useMemo(() => {
    const period = `${formatIsoToBr(appliedFilters.startDate)} a ${formatIsoToBr(appliedFilters.endDate)}`
    if (appliedFilters.rationId === null) return `${period} · Todas as categorias`
    const rationName = rationNameById.get(appliedFilters.rationId) ?? `Categoria #${appliedFilters.rationId}`
    return `${period} · ${rationName}`
  }, [appliedFilters, rationNameById])

  function handleSubmit() {
    const error = validateFilters(filters)
    setFormError(error ?? '')
    if (error) return
    void loadReport(filters)
  }

  function handleReset() {
    setFormError('')
    const defaults = defaultFilters()
    setFilters(defaults)
    void loadReport(defaults)
  }

  async function handleExport(format: ExportFormat) {
    setExporting(format)
    setPageError('')
    try {
      const response = await fetch(
        `/api/reports/distribution-volume-by-month/export?format=${format}&${buildQuery(appliedFilters)}`,
        { credentials: 'same-origin' },
      )
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { detail?: string } | null
        throw new Error(payload?.detail ?? 'Não foi possível exportar o relatório')
      }
      const blob = await response.blob()
      const disposition = response.headers.get('content-disposition') ?? ''
      const match = disposition.match(/filename="?([^";]+)"?/i)
      const filename = match?.[1] ?? `relatorio_volume_racao.${format}`
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (cause) {
      setPageError(messageOf(cause))
    } finally {
      setExporting(null)
    }
  }

  return (
    <>
      <PageHeader title="Relatórios" />
      <div className="stack">
        <p className="page-subtitle">
          Volume de ração dispensado por mês. {PAGE_NOTE}
        </p>
        {pageError ? <Notice>{pageError}</Notice> : null}

        <section className="panel page-card">
          <h2 className="panel-title">Filtros do relatório</h2>
          <div className="filters-grid">
            <Field label="Período inicial">
              <input
                type="date"
                value={filters.startDate}
                disabled={loading}
                onChange={(event) => { setFilters({ ...filters, startDate: event.target.value }); setFormError('') }}
              />
            </Field>
            <Field label="Período final">
              <input
                type="date"
                value={filters.endDate}
                disabled={loading}
                onChange={(event) => { setFilters({ ...filters, endDate: event.target.value }); setFormError('') }}
              />
            </Field>
            <Field label="Categoria (tipo de ração)">
              <select
                value={filters.rationId === null ? '' : String(filters.rationId)}
                disabled={loading}
                onChange={(event) => {
                  setFilters({ ...filters, rationId: event.target.value === '' ? null : Number(event.target.value) })
                  setFormError('')
                }}
              >
                <option value="">Todas as categorias</option>
                {rations.map(ration => <option key={ration.id} value={ration.id}>{ration.name}</option>)}
              </select>
            </Field>
          </div>
          {formError ? <p className="notice filter-error" role="alert">{formError}</p> : null}
          <div className="actions" style={{ marginTop: 16 }}>
            <button type="button" className="primary" disabled={loading} onClick={handleSubmit}>
              <IconFilter size={16} />
              Gerar relatório
            </button>
            <button type="button" disabled={loading} onClick={handleReset}>
              <IconRefresh size={16} />
              Limpar filtros
            </button>
          </div>
        </section>

        {report && monthRows.length > 0 ? (
          <>
            <div className="totals-grid">
              {unitTotals.map((total) => (
                <article key={total.unit} className="panel page-card stat-card">
                  <span className="stat-label">Volume total ({total.unit})</span>
                  <strong className="stat-value">{formatVolume(total.volume)} {total.unit}</strong>
                  <span className="stat-note">{total.distributions} distribuição(ões)</span>
                </article>
              ))}
              <article className="panel page-card stat-card">
                <span className="stat-label">Meses com movimento</span>
                <strong className="stat-value">{report.summary.periods_count}</strong>
                <span className="stat-note">{periodLabel}</span>
              </article>
            </div>

            <div className="charts-grid">
              <section className="panel page-card chart-card">
                <h2 className="panel-title">Volume dispensado por mês</h2>
                <MonthlyVolumeChart months={report.data} />
              </section>
              <section className="panel page-card chart-card">
                <h2 className="panel-title">Participação por tipo de ração</h2>
                <RationShareChart months={report.data} />
              </section>
            </div>

            <section className="panel page-card">
              <h2 className="panel-title">Exportar relatório</h2>
              <div className="action-row">
                <button type="button" className="primary" disabled={exporting !== null} onClick={() => void handleExport('csv')}>
                  <IconFileText size={16} />
                  {exporting === 'csv' ? 'Gerando...' : 'Exportar CSV'}
                </button>
                <button type="button" className="primary" disabled={exporting !== null} onClick={() => void handleExport('xlsx')}>
                  <IconFileSpreadsheet size={16} />
                  {exporting === 'xlsx' ? 'Gerando...' : 'Exportar Excel'}
                </button>
                <button type="button" className="primary" disabled={exporting !== null} onClick={() => void handleExport('pdf')}>
                  <IconFileTypePdf size={16} />
                  {exporting === 'pdf' ? 'Gerando...' : 'Exportar PDF'}
                </button>
                <span className="stat-note">O arquivo usa exatamente os filtros do relatório exibido.</span>
              </div>
            </section>

            <section className="panel page-card">
              <h2 className="panel-title">Detalhamento mensal</h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>Tipo de Ração</th>
                      <th>Unidade</th>
                      <th className="num">Volume</th>
                      <th className="num">Distribuições</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthRows.map((month) => (
                      <Fragment key={month.key}>
                        {month.rations.map((ration, index) => (
                          <tr key={`${month.key}-${ration.ration_id}`}>
                            <td>{index === 0 ? month.label : ''}</td>
                            <td>{ration.ration_name}</td>
                            <td>{ration.unit}</td>
                            <td className="num">{formatVolume(ration.volume)} {ration.unit}</td>
                            <td className="num">{ration.distribution_count}</td>
                          </tr>
                        ))}
                        {month.subtotals.map((subtotal) => (
                          <tr key={`${month.key}-sub-${subtotal.unit}`} className="subtotal-row">
                            <td>{month.label}</td>
                            <td colSpan={2}>Subtotal do mês ({subtotal.unit})</td>
                            <td className="num">{formatVolume(subtotal.volume)} {subtotal.unit}</td>
                            <td className="num">{subtotal.distributions}</td>
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
                  <tfoot>
                    {unitTotals.map((total) => (
                      <tr key={`total-${total.unit}`} className="total-row">
                        <td colSpan={2}>TOTAL ({total.unit})</td>
                        <td>{total.unit}</td>
                        <td className="num">{formatVolume(total.volume)} {total.unit}</td>
                        <td className="num">{total.distributions}</td>
                      </tr>
                    ))}
                  </tfoot>
                </table>
              </div>
            </section>
          </>
        ) : (!loading && report ? (
          <section className="panel page-card">
            <p className="empty-state">Nenhum dado encontrado para o período e filtros informados.</p>
          </section>
        ) : null)}
      </div>
    </>
  )
}
