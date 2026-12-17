'use client'

import { useEffect, useState } from 'react'
import { DataTable, Field, Notice, PageHeader, Panel } from '@/shared/components/ui'
import { api, messageOf } from '@/shared/lib/client-api'

type Stock = { id: number; name: string }
type Report = {
  summary: { total_volume: number; total_distributions: number; periods_count: number; totals_by_unit: Record<string, { volume: number; distributions: number }> }
  data: Array<{ month_year: string; rations: Array<{ ration_name: string; unit: string; volume: number; distribution_count: number }> }>
}

export function ReportsView() {
  const [stocks, setStocks] = useState<Stock[]>([])
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [month, setMonth] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [rationId, setRationId] = useState('')
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState('')

  useEffect(() => { api<[Stock[], number]>('/ration-stock').then((page) => setStocks(page[0])).catch(() => undefined) }, [])

  function query() {
    const params = new URLSearchParams()
    if (start || end) {
      if (start) params.set('start_date', start)
      if (end) params.set('end_date', end)
    } else {
      if (year) params.set('year', year)
      if (month) params.set('month', month)
    }
    if (rationId) params.set('ration_id', rationId)
    return params.toString()
  }

  async function load() {
    setError('')
    try {
      setReport(await api<Report>(`/reports/distribution-volume-by-month?${query()}`))
    } catch (cause) {
      setReport(null)
      setError(messageOf(cause))
    }
  }

  const rows = (report?.data ?? []).flatMap((period) => period.rations.map((ration, index) => ({
    id: `${period.month_year}-${ration.ration_name}-${index}`,
    cells: {
      month: period.month_year,
      name: ration.ration_name,
      unit: ration.unit,
      volume: ration.volume,
      count: ration.distribution_count,
    },
  })))
  const search = query()

  return (
    <>
      <PageHeader title="Relatórios" />
      {error ? <Notice>{error}</Notice> : null}
      <Panel title="Filtros">
        <div className="grid">
          <Field label="Ano"><input value={year} onChange={(event) => setYear(event.target.value)} /></Field>
          <Field label="Mês"><input value={month} placeholder="1 a 12" onChange={(event) => setMonth(event.target.value)} /></Field>
          <Field label="Início"><input type="date" value={start} onChange={(event) => setStart(event.target.value)} /></Field>
          <Field label="Fim"><input type="date" value={end} onChange={(event) => setEnd(event.target.value)} /></Field>
          <Field label="Ração">
            <select value={rationId} onChange={(event) => setRationId(event.target.value)}>
              <option value="">Todas</option>
              {stocks.map((stock) => <option key={stock.id} value={stock.id}>{stock.name}</option>)}
            </select>
          </Field>
        </div>
        <div className="actions" style={{ marginTop: 12 }}>
          <button type="button" onClick={() => void load()}>Consultar</button>
          <a className="button" href={`/api/reports/distribution-volume-by-month/export?format=csv&${search}`}>CSV</a>
          <a className="button" href={`/api/reports/distribution-volume-by-month/export?format=xlsx&${search}`}>XLSX</a>
          <a className="button" href={`/api/reports/distribution-volume-by-month/export?format=pdf&${search}`}>PDF</a>
        </div>
      </Panel>
      {report ? (
        <p>Volume {report.summary.total_volume} em {report.summary.total_distributions} distribuições, {report.summary.periods_count} períodos. Registros antigos ficam de fora.</p>
      ) : null}
      <DataTable
        columns={[{ key: 'month', label: 'Mês' }, { key: 'name', label: 'Ração' }, { key: 'unit', label: 'Unidade' }, { key: 'volume', label: 'Volume' }, { key: 'count', label: 'Distribuições' }]}
        rows={rows}
      />
    </>
  )
}
