'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { DataTable, Field, Notice, PageHeader, Panel } from '@/shared/components/ui'
import { api, messageOf, withoutId } from '@/shared/lib/client-api'

type Option = { id: number; name: string }
type Distribution = { id: number; ration_id: number; beneficiary_id: number; amount: number; date: string; observations: string | null }
type SessionUser = { role: string }

const blank = { id: 0, ration_id: 0, beneficiary_id: 0, amount: 1, date: '', observations: '' }

export function DistributionsView() {
  const [rows, setRows] = useState<Distribution[]>([])
  const [stocks, setStocks] = useState<Option[]>([])
  const [people, setPeople] = useState<Option[]>([])
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')
  const [canSeeOld, setCanSeeOld] = useState(false)
  const [includeOld, setIncludeOld] = useState(false)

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
      setForm(blank)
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
      <PageHeader title="Distribuições">
        {canSeeOld ? (
          <label className="check">
            <input type="checkbox" checked={includeOld} onChange={(event) => {
              setIncludeOld(event.target.checked)
              load(event.target.checked).catch((cause: unknown) => setError(messageOf(cause)))
            }} />
            Ver registros antigos
          </label>
        ) : null}
      </PageHeader>
      {error ? <Notice>{error}</Notice> : null}
      <Panel title={form.id ? 'Editar distribuição' : 'Nova distribuição'}>
        <form className="grid" onSubmit={(event) => void save(event)}>
          <Field label="Beneficiário">
            <select value={form.beneficiary_id} required onChange={(event) => setForm({ ...form, beneficiary_id: Number(event.target.value) })}>
              <option value={0}>Selecione</option>
              {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
          </Field>
          <Field label="Ração">
            <select value={form.ration_id} required onChange={(event) => setForm({ ...form, ration_id: Number(event.target.value) })}>
              <option value={0}>Selecione</option>
              {stocks.map((stock) => <option key={stock.id} value={stock.id}>{stock.name}</option>)}
            </select>
          </Field>
          <Field label="Quantidade"><input type="number" min="0.01" step="0.01" value={form.amount} required onChange={(event) => setForm({ ...form, amount: Number(event.target.value) })} /></Field>
          <Field label="Data"><input type="datetime-local" value={form.date.slice(0, 16)} required onChange={(event) => setForm({ ...form, date: event.target.value })} /></Field>
          <Field label="Observações"><input value={form.observations} onChange={(event) => setForm({ ...form, observations: event.target.value })} /></Field>
          <div className="actions wide">
            <button type="submit">{form.id ? 'Salvar' : 'Registrar'}</button>
            {form.id ? <button type="button" className="ghost" onClick={() => setForm(blank)}>Cancelar</button> : null}
          </div>
        </form>
      </Panel>
      <DataTable
        columns={[{ key: 'date', label: 'Data' }, { key: 'person', label: 'Beneficiário' }, { key: 'stock', label: 'Ração' }, { key: 'amount', label: 'Quantidade' }, { key: 'actions', label: 'Ações' }]}
        rows={rows.map((row) => ({
          id: row.id,
          cells: {
            date: row.date,
            person: people.find((person) => person.id === row.beneficiary_id)?.name ?? row.beneficiary_id,
            stock: stocks.find((stock) => stock.id === row.ration_id)?.name ?? row.ration_id,
            amount: row.amount,
            actions: (
              <div className="actions">
                <button type="button" className="ghost" onClick={() => setForm({ ...row, observations: row.observations ?? '', date: row.date.replace(' ', 'T').slice(0, 16) })}>Editar</button>
                <button type="button" className="danger" onClick={() => void remove(row)}>Excluir</button>
              </div>
            ),
          },
        }))}
      />
    </>
  )
}
