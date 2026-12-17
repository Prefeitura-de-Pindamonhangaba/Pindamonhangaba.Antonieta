'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { DataTable, Field, Notice, PageHeader, Panel } from '@/shared/components/ui'
import { api, messageOf } from '@/shared/lib/client-api'

type Stock = { id: number; name: string; description: string; unit: string; stock: number }

const blank = { id: 0, name: '', description: '', unit: 'kg', stock: 0 }

export function StocksView() {
  const [rows, setRows] = useState<Stock[]>([])
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')

  async function load() {
    const page = await api<[Stock[], number]>('/ration-stock')
    setRows(page[0])
  }

  useEffect(() => { load().catch((cause: unknown) => setError(messageOf(cause))) }, [])

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      if (form.id) {
        await api(`/ration-stock/${form.id}`, { method: 'PATCH', body: { id: form.id, name: form.name, description: form.description } })
      } else {
        await api('/ration-stock', { method: 'POST', body: { name: form.name, description: form.description, unit: form.unit, stock: Number(form.stock) } })
      }
      setForm(blank)
      await load()
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  async function remove(row: Stock) {
    if (!window.confirm(`Excluir ${row.name}?`)) return
    try {
      await api(`/ration-stock/${row.id}`, { method: 'DELETE' })
      await load()
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  return (
    <>
      <PageHeader title="Estoques" />
      {error ? <Notice>{error}</Notice> : null}
      <Panel title={form.id ? 'Editar ração' : 'Nova ração'}>
        <form className="grid" onSubmit={(event) => void save(event)}>
          <Field label="Nome"><input value={form.name} required onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
          <Field label="Unidade"><input value={form.unit} required disabled={form.id > 0} onChange={(event) => setForm({ ...form, unit: event.target.value })} /></Field>
          <Field label="Descrição"><input value={form.description} required onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
          <Field label="Saldo inicial"><input type="number" min={0} step="0.01" value={form.stock} disabled={form.id > 0} onChange={(event) => setForm({ ...form, stock: Number(event.target.value) })} /></Field>
          <div className="actions wide">
            <button type="submit">{form.id ? 'Salvar metadados' : 'Cadastrar'}</button>
            {form.id ? <button type="button" className="ghost" onClick={() => setForm(blank)}>Cancelar</button> : null}
          </div>
        </form>
      </Panel>
      <DataTable
        columns={[{ key: 'name', label: 'Ração' }, { key: 'unit', label: 'Unidade' }, { key: 'stock', label: 'Saldo' }, { key: 'actions', label: 'Ações' }]}
        rows={rows.map((row) => ({
          id: row.id,
          cells: {
            name: row.name,
            unit: row.unit,
            stock: row.stock,
            actions: (
              <div className="actions">
                <button type="button" className="ghost" onClick={() => setForm(row)}>Editar</button>
                <button type="button" className="danger" onClick={() => void remove(row)}>Excluir</button>
              </div>
            ),
          },
        }))}
      />
    </>
  )
}
