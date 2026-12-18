'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { DataTable, Field, Notice, PageHeader, SearchField } from '@/shared/components/ui'
import { IconEdit, IconPlus, IconTrash } from '@/shared/components/icons'
import { api, messageOf, withoutId } from '@/shared/lib/client-api'

type Option = { id: number; name: string }
type Distribution = { id: number; ration_id: number; beneficiary_id: number; amount: number; date: string; observations: string | null }
type SessionUser = { role: string }

const blank = { id: 0, ration_id: 0, beneficiary_id: 0, amount: 1, date: '', observations: '' }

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

export function DistributionsView() {
  const [rows, setRows] = useState<Distribution[]>([])
  const [stocks, setStocks] = useState<Option[]>([])
  const [people, setPeople] = useState<Option[]>([])
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')
  const [canSeeOld, setCanSeeOld] = useState(false)
  const [includeOld, setIncludeOld] = useState(false)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)

  const load = useCallback(async (old: boolean) => {
    const [page, stockPage, peoplePage] = await Promise.all([
      api<[Distribution[], number]>(`/distribution${old ? '?include_old=true' : ''}`),
      api<[Option[], number]>('/ration-stock'),
      api<[Option[], number]>('/beneficiary'),
    ])
    setRows(page[0])
    setStocks(stockPage[0])
    setPeople(peoplePage[0])
  }, [])

  useEffect(() => {
    api<SessionUser>('/auth/me').then((user) => setCanSeeOld(user.role === 'gestor' || user.role === 'administrador')).catch(() => undefined)
    load(false).catch((cause: unknown) => setError(messageOf(cause)))
  }, [load])

  const personName = useCallback((id: number) => people.find(person => person.id === id)?.name ?? String(id), [people])
  const stockName = useCallback((id: number) => stocks.find(stock => stock.id === id)?.name ?? String(id), [stocks])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return rows
    return rows.filter(row =>
      [personName(row.beneficiary_id), stockName(row.ration_id), row.observations ?? '']
        .some(value => value.toLowerCase().includes(term)))
  }, [rows, search, personName, stockName])

  function startNew() {
    setForm(blank)
    setShowForm(true)
  }

  function edit(row: Distribution) {
    setForm({ ...row, observations: row.observations ?? '', date: row.date.replace(' ', 'T').slice(0, 16) })
    setShowForm(true)
  }

  function cancelForm() {
    setForm(blank)
    setShowForm(false)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    const payload = {
      ...form,
      amount: Number(form.amount),
      ration_id: Number(form.ration_id),
      beneficiary_id: Number(form.beneficiary_id),
      date: form.date.length === 16 ? `${form.date}:00` : form.date,
      observations: form.observations.trim() || null,
    }
    try {
      if (form.id) await api(`/distribution/${form.id}`, { method: 'PUT', body: payload })
      else await api('/distribution', { method: 'POST', body: withoutId(payload) })
      cancelForm()
      await load(includeOld)
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  async function remove(row: Distribution) {
    if (!window.confirm('Excluir esta distribuição?')) return
    try {
      await api(`/distribution/${row.id}`, { method: 'DELETE' })
      await load(includeOld)
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  return (
    <>
      <PageHeader title="Distribuições" />
      {error ? <Notice>{error}</Notice> : null}
      <div className="toolbar">
        <div className="toolbar-left">
          <SearchField value={search} onChange={setSearch} placeholder="Buscar por beneficiário, ração ou observações..." />
        </div>
        <div className="toolbar-right">
          {canSeeOld ? (
            <label className="check">
              <input type="checkbox" checked={includeOld} onChange={(event) => {
                setIncludeOld(event.target.checked)
                load(event.target.checked).catch((cause: unknown) => setError(messageOf(cause)))
              }} />
              Ver registros antigos
            </label>
          ) : null}
          <button type="button" className="primary" onClick={startNew}>
            <IconPlus size={16} />
            Registrar Nova Distribuição
          </button>
        </div>
      </div>

      {showForm ? (
        <section className="panel page-card">
          <h2 className="panel-title">{form.id ? 'Editar distribuição' : 'Registrar Nova Distribuição'}</h2>
          <form className="grid" onSubmit={(event) => void save(event)}>
            <Field label="Beneficiário" required>
              <select value={form.beneficiary_id} required onChange={(event) => setForm({ ...form, beneficiary_id: Number(event.target.value) })}>
                <option value={0}>Selecione</option>
                {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </Field>
            <Field label="Tipo de Ração" required>
              <select value={form.ration_id} required onChange={(event) => setForm({ ...form, ration_id: Number(event.target.value) })}>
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
            <Field label="Observações" wide>
              <input value={form.observations} onChange={(event) => setForm({ ...form, observations: event.target.value })} />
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
            { key: 'person', label: 'Beneficiário' },
            { key: 'stock', label: 'Tipo de Ração' },
            { key: 'amount', label: 'Quantidade' },
            { key: 'observations', label: 'Observações' },
            { key: 'actions', label: 'Ações' },
          ]}
          rows={filtered.map((row) => ({
            id: row.id,
            cells: {
              date: formatDateTime(row.date),
              person: personName(row.beneficiary_id),
              stock: stockName(row.ration_id),
              amount: `${formatAmount(row.amount)} kg`,
              observations: row.observations ?? '',
              actions: (
                <div className="table-actions">
                  <button type="button" className="icon-btn" title="Editar" aria-label="Editar distribuição" onClick={() => edit(row)}>
                    <IconEdit size={18} />
                  </button>
                  <button type="button" className="icon-btn danger-text" title="Excluir" aria-label="Excluir distribuição" onClick={() => void remove(row)}>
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
