'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { DataTable, Field, Notice, PageHeader, Panel } from '@/shared/components/ui'
import { api, messageOf, withoutId } from '@/shared/lib/client-api'

type Stock = { id: number; name: string }
type InputRow = { id: number; ration_stock_id: number; amount: number; date: string; description: string }

const blank = { id: 0, ration_stock_id: 0, amount: 1, date: '', description: '' }

function stamp(value: string): string {
  return value.length === 16 ? `${value}:00` : value
}

export function InputsView() {
  const [rows, setRows] = useState<InputRow[]>([])
  const [stocks, setStocks] = useState<Stock[]>([])
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')

  async function load() {
    const [page, stockPage] = await Promise.all([
      api<[InputRow[], number]>('/ration-input'),
      api<[Stock[], number]>('/ration-stock'),
    ])
    setRows(page[0])
    setStocks(stockPage[0])
  }

  useEffect(() => { load().catch((cause: unknown) => setError(messageOf(cause))) }, [])

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    const payload = { ...form, date: stamp(form.date), amount: Number(form.amount), ration_stock_id: Number(form.ration_stock_id) }
    try {
      if (form.id) await api(`/ration-input/${form.id}`, { method: 'PUT', body: payload })
      else await api('/ration-input', { method: 'POST', body: withoutId(payload) })
      setForm(blank)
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
      <Panel title={form.id ? 'Editar entrada' : 'Nova entrada'}>
        <form className="grid" onSubmit={(event) => void save(event)}>
          <Field label="Ração">
            <select value={form.ration_stock_id} required onChange={(event) => setForm({ ...form, ration_stock_id: Number(event.target.value) })}>
              <option value={0}>Selecione</option>
              {stocks.map((stock) => <option key={stock.id} value={stock.id}>{stock.name}</option>)}
            </select>
          </Field>
          <Field label="Quantidade"><input type="number" min="0.01" step="0.01" value={form.amount} required onChange={(event) => setForm({ ...form, amount: Number(event.target.value) })} /></Field>
          <Field label="Data"><input type="datetime-local" value={form.date.slice(0, 16)} required onChange={(event) => setForm({ ...form, date: event.target.value })} /></Field>
          <Field label="Descrição"><input value={form.description} required onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
          <div className="actions wide">
            <button type="submit">{form.id ? 'Salvar' : 'Registrar'}</button>
            {form.id ? <button type="button" className="ghost" onClick={() => setForm(blank)}>Cancelar</button> : null}
          </div>
        </form>
      </Panel>
      <DataTable
        columns={[{ key: 'date', label: 'Data' }, { key: 'stock', label: 'Ração' }, { key: 'amount', label: 'Quantidade' }, { key: 'description', label: 'Descrição' }, { key: 'actions', label: 'Ações' }]}
        rows={rows.map((row) => ({
          id: row.id,
          cells: {
            date: row.date,
            stock: stocks.find((stock) => stock.id === row.ration_stock_id)?.name ?? row.ration_stock_id,
            amount: row.amount,
            description: row.description,
            actions: (
              <div className="actions">
                <button type="button" className="ghost" onClick={() => setForm({ ...row, date: row.date.replace(' ', 'T').slice(0, 16) })}>Editar</button>
                <button type="button" className="danger" onClick={() => void remove(row)}>Excluir</button>
              </div>
            ),
          },
        }))}
      />
    </>
  )
}
