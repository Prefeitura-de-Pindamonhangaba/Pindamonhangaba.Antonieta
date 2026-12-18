'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { DataTable, Field, Notice, PageHeader, SearchField } from '@/shared/components/ui'
import { IconEdit, IconPlus, IconTrash } from '@/shared/components/icons'
import { api, messageOf, withoutId } from '@/shared/lib/client-api'

type Stock = { id: number; name: string }
type InputRow = { id: number; ration_stock_id: number; amount: number; date: string; description: string }

const blank = { id: 0, ration_stock_id: 0, amount: 1, date: '', description: '' }

function stamp(value: string): string {
  return value.length === 16 ? `${value}:00` : value
}

function formatDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

function formatAmount(value: number): string {
  return Number(value || 0).toFixed(2).replace('.', ',')
}

export function InputsView() {
  const [rows, setRows] = useState<InputRow[]>([])
  const [stocks, setStocks] = useState<Stock[]>([])
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)

  async function load() {
    const [page, stockPage] = await Promise.all([
      api<[InputRow[], number]>('/ration-input'),
      api<[Stock[], number]>('/ration-stock'),
    ])
    setRows(page[0])
    setStocks(stockPage[0])
  }

  useEffect(() => { load().catch((cause: unknown) => setError(messageOf(cause))) }, [])

  const stockName = (id: number) => stocks.find(stock => stock.id === id)?.name ?? String(id)

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return rows
    return rows.filter(row =>
      [stockName(row.ration_stock_id), row.description].some(value => value.toLowerCase().includes(term)))
  }, [rows, search, stocks]) // eslint-disable-line react-hooks/exhaustive-deps

  function startNew() {
    setForm(blank)
    setShowForm(true)
  }

  function edit(row: InputRow) {
    setForm({ ...row, date: row.date.replace(' ', 'T').slice(0, 16) })
    setShowForm(true)
  }

  function cancelForm() {
    setForm(blank)
    setShowForm(false)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    const payload = { ...form, date: stamp(form.date), amount: Number(form.amount), ration_stock_id: Number(form.ration_stock_id) }
    try {
      if (form.id) await api(`/ration-input/${form.id}`, { method: 'PUT', body: payload })
      else await api('/ration-input', { method: 'POST', body: withoutId(payload) })
      cancelForm()
      await load()
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  async function remove(row: InputRow) {
    if (!window.confirm('Excluir esta entrada?')) return
    try {
      await api(`/ration-input/${row.id}`, { method: 'DELETE' })
      await load()
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  return (
    <>
      <PageHeader title="Entradas" />
      {error ? <Notice>{error}</Notice> : null}
      <div className="toolbar">
        <div className="toolbar-left">
          <SearchField value={search} onChange={setSearch} placeholder="Buscar por tipo de ração..." />
        </div>
        <div className="toolbar-right">
          <button type="button" className="primary" onClick={startNew}>
            <IconPlus size={16} />
            Registrar Nova Entrada
          </button>
        </div>
      </div>

      {showForm ? (
        <section className="panel page-card">
          <h2 className="panel-title">{form.id ? 'Editar entrada' : 'Registrar Nova Entrada'}</h2>
          <form className="grid" onSubmit={(event) => void save(event)}>
            <Field label="Tipo de Ração" required>
              <select value={form.ration_stock_id} required onChange={(event) => setForm({ ...form, ration_stock_id: Number(event.target.value) })}>
                <option value={0}>Selecione</option>
                {stocks.map((stock) => <option key={stock.id} value={stock.id}>{stock.name}</option>)}
              </select>
            </Field>
            <Field label="Quantidade" required>
              <input type="number" min="0.01" step="0.01" value={form.amount} required onChange={(event) => setForm({ ...form, amount: Number(event.target.value) })} />
            </Field>
            <Field label="Data" required>
              <input type="datetime-local" value={form.date.slice(0, 16)} required onChange={(event) => setForm({ ...form, date: event.target.value })} />
            </Field>
            <Field label="Descrição" required>
              <input value={form.description} required onChange={(event) => setForm({ ...form, description: event.target.value })} />
            </Field>
            <div className="actions wide">
              <button type="submit">{form.id ? 'Salvar' : 'Registrar'}</button>
              <button type="button" className="ghost" onClick={cancelForm}>Cancelar</button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="panel page-card">
        <DataTable
          columns={[
            { key: 'date', label: 'Data' },
            { key: 'stock', label: 'Tipo de Ração' },
            { key: 'amount', label: 'Quantidade' },
            { key: 'description', label: 'Descrição' },
            { key: 'actions', label: 'Ações' },
          ]}
          rows={filtered.map((row) => ({
            id: row.id,
            cells: {
              date: formatDateTime(row.date),
              stock: stockName(row.ration_stock_id),
              amount: `${formatAmount(row.amount)} kg`,
              description: row.description,
              actions: (
                <div className="table-actions">
                  <button type="button" className="icon-btn" title="Editar" aria-label="Editar entrada" onClick={() => edit(row)}>
                    <IconEdit size={18} />
                  </button>
                  <button type="button" className="icon-btn danger-text" title="Excluir" aria-label="Excluir entrada" onClick={() => void remove(row)}>
                    <IconTrash size={18} />
                  </button>
                </div>
              ),
            },
          }))}
          empty="Nenhum registro encontrado."
        />
      </section>
    </>
  )
}
