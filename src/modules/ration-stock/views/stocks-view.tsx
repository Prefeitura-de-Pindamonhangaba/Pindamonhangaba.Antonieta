'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { DataTable, Field, Notice, PageHeader, SearchField } from '@/shared/components/ui'
import { IconEdit, IconPlus, IconTrash } from '@/shared/components/icons'
import { api, messageOf } from '@/shared/lib/client-api'

type Stock = { id: number; name: string; description: string; unit: string; stock: number }

const blank = { id: 0, name: '', description: '', unit: 'kg', stock: 0 }

export function StocksView() {
  const [rows, setRows] = useState<Stock[]>([])
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)

  async function load() {
    const page = await api<[Stock[], number]>('/ration-stock')
    setRows(page[0])
  }

  useEffect(() => { load().catch((cause: unknown) => setError(messageOf(cause))) }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return rows
    return rows.filter(row =>
      [row.name, row.description, row.unit].some(value => (value ?? '').toLowerCase().includes(term)))
  }, [rows, search])

  function startNew() {
    setForm(blank)
    setShowForm(true)
  }

  function edit(row: Stock) {
    setForm(row)
    setShowForm(true)
  }

  function cancelForm() {
    setForm(blank)
    setShowForm(false)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      if (form.id) {
        await api(`/ration-stock/${form.id}`, { method: 'PATCH', body: { id: form.id, name: form.name, description: form.description } })
      } else {
        await api('/ration-stock', { method: 'POST', body: { name: form.name, description: form.description, unit: form.unit, stock: Number(form.stock) } })
      }
      cancelForm()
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
      <div className="toolbar">
        <div className="toolbar-left">
          <SearchField value={search} onChange={setSearch} placeholder="Buscar por nome ou descrição..." />
        </div>
        <div className="toolbar-right">
          <button type="button" className="primary" onClick={startNew}>
            <IconPlus size={16} />
            Adicionar Nova Ração
          </button>
        </div>
      </div>

      {showForm ? (
        <section className="panel page-card">
          <h2 className="panel-title">{form.id ? 'Editar ração' : 'Adicionar Nova Ração'}</h2>
          <form className="grid" onSubmit={(event) => void save(event)}>
            <Field label="Nome" required>
              <input value={form.name} required onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </Field>
            <Field label="Unidade" required>
              <input value={form.unit} required disabled={form.id > 0} onChange={(event) => setForm({ ...form, unit: event.target.value })} />
            </Field>
            <Field label="Descrição" required>
              <input value={form.description} required onChange={(event) => setForm({ ...form, description: event.target.value })} />
            </Field>
            <Field label="Saldo inicial">
              <input type="number" min={0} step="0.01" value={form.stock} disabled={form.id > 0} onChange={(event) => setForm({ ...form, stock: Number(event.target.value) })} />
            </Field>
            <div className="actions wide">
              <button type="submit">{form.id ? 'Salvar metadados' : 'Cadastrar'}</button>
              <button type="button" className="ghost" onClick={cancelForm}>Cancelar</button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="panel page-card">
        <DataTable
          columns={[
            { key: 'name', label: 'Nome' },
            { key: 'description', label: 'Descrição' },
            { key: 'unit', label: 'Unidade' },
            { key: 'stock', label: 'Estoque' },
            { key: 'actions', label: 'Ações' },
          ]}
          rows={filtered.map((row) => ({
            id: row.id,
            cells: {
              name: row.name,
              description: row.description,
              unit: row.unit,
              stock: `${Number(row.stock || 0).toFixed(2).replace('.', ',')} ${row.unit}`,
              actions: (
                <div className="table-actions">
                  <button type="button" className="icon-btn" title="Editar" aria-label={`Editar ${row.name}`} onClick={() => edit(row)}>
                    <IconEdit size={18} />
                  </button>
                  <button type="button" className="icon-btn danger-text" title="Excluir" aria-label={`Excluir ${row.name}`} onClick={() => void remove(row)}>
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
