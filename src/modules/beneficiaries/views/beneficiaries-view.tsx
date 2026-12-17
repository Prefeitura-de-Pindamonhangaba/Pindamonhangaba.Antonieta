'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { DataTable, Field, Notice, PageHeader, Panel } from '@/shared/components/ui'
import { api, messageOf, withoutId } from '@/shared/lib/client-api'

type Beneficiary = {
  id: number
  name: string
  document: string
  contact: string
  street: string
  number: string | null
  neighborhood: string
  complement: string | null
  city: string | null
  state: string | null
  zip_code: string | null
  mother_name: string | null
  birth_date: string | null
  qtd_dogs: number | null
  qtd_castred_dogs: number | null
  qtd_cats: number | null
  qtd_castred_cats: number | null
  government_benefit: boolean | null
  receives_basic_basket: boolean | null
  receives_bpc_loas: boolean | null
  cadunico_code: string | null
  income_range: string | null
  how_did_you_hear: string | null
  observations: string | null
}

type SessionUser = { role: string }

const blank = {
  id: 0, name: '', document: '', contact: '', street: '', number: '', neighborhood: '', complement: '',
  city: 'Pindamonhangaba', state: 'SP', zip_code: '', mother_name: '', birth_date: '',
  qtd_dogs: 0, qtd_castred_dogs: 0, qtd_cats: 0, qtd_castred_cats: 0,
  government_benefit: false, receives_basic_basket: false, receives_bpc_loas: false,
  cadunico_code: '', income_range: '', how_did_you_hear: '', observations: '',
}

function text(value: string): string | null {
  const trimmed = value.trim()
  return trimmed.length === 0 ? null : trimmed
}

export function BeneficiariesView() {
  const [rows, setRows] = useState<Beneficiary[]>([])
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')
  const [canSeeOld, setCanSeeOld] = useState(false)
  const [includeOld, setIncludeOld] = useState(false)
  const [neighborhood, setNeighborhood] = useState('')
  const [street, setStreet] = useState('')

  const load = useCallback(async (old: boolean, nextNeighborhood: string, nextStreet: string) => {
    const query = old ? '?include_old=true' : ''
    if (nextNeighborhood.trim()) {
      const found = await api<{ beneficiaries: Beneficiary[] }>(`/beneficiary/search/neighborhood/${encodeURIComponent(nextNeighborhood.trim())}${query}`)
      setRows(found.beneficiaries)
      return
    }
    if (nextStreet.trim()) {
      const found = await api<{ beneficiaries: Beneficiary[] }>(`/beneficiary/search/street/${encodeURIComponent(nextStreet.trim())}${query}`)
      setRows(found.beneficiaries)
      return
    }
    const page = await api<[Beneficiary[], number]>(`/beneficiary${query}`)
    setRows(page[0])
  }, [])

  useEffect(() => {
    api<SessionUser>('/auth/me')
      .then((user) => setCanSeeOld(user.role === 'gestor' || user.role === 'administrador'))
      .catch((cause: unknown) => setError(messageOf(cause)))
    load(false, '', '').catch((cause: unknown) => setError(messageOf(cause)))
  }, [load])

  function edit(row: Beneficiary) {
    setForm({
      ...blank,
      ...row,
      number: row.number ?? '',
      complement: row.complement ?? '',
      city: row.city ?? 'Pindamonhangaba',
      state: row.state ?? 'SP',
      zip_code: row.zip_code ?? '',
      mother_name: row.mother_name ?? '',
      birth_date: row.birth_date ?? '',
      qtd_dogs: row.qtd_dogs ?? 0,
      qtd_castred_dogs: row.qtd_castred_dogs ?? 0,
      qtd_cats: row.qtd_cats ?? 0,
      qtd_castred_cats: row.qtd_castred_cats ?? 0,
      government_benefit: Boolean(row.government_benefit),
      receives_basic_basket: Boolean(row.receives_basic_basket),
      receives_bpc_loas: Boolean(row.receives_bpc_loas),
      cadunico_code: row.cadunico_code ?? '',
      income_range: row.income_range ?? '',
      how_did_you_hear: row.how_did_you_hear ?? '',
      observations: row.observations ?? '',
    })
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    const payload = {
      ...form,
      number: text(form.number),
      complement: text(form.complement),
      zip_code: text(form.zip_code),
      mother_name: text(form.mother_name),
      birth_date: text(form.birth_date),
      cadunico_code: text(form.cadunico_code),
      income_range: text(form.income_range),
      how_did_you_hear: text(form.how_did_you_hear),
      observations: text(form.observations),
    }
    try {
      if (form.id) await api('/beneficiary', { method: 'PUT', body: payload })
      else await api('/beneficiary', { method: 'POST', body: withoutId(payload) })
      setForm(blank)
      await load(includeOld, neighborhood, street)
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  async function remove(row: Beneficiary) {
    if (!window.confirm(`Excluir ${row.name}?`)) return
    try {
      await api(`/beneficiary/${row.id}`, { method: 'DELETE' })
      await load(includeOld, neighborhood, street)
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  return (
    <>
      <PageHeader title="Beneficiários">
        {canSeeOld ? (
          <label className="check">
            <input type="checkbox" checked={includeOld} onChange={(event) => {
              setIncludeOld(event.target.checked)
              load(event.target.checked, neighborhood, street).catch((cause: unknown) => setError(messageOf(cause)))
            }} />
            Ver registros antigos
          </label>
        ) : null}
      </PageHeader>
      {error ? <Notice>{error}</Notice> : null}
      <Panel title={form.id ? 'Editar beneficiário' : 'Novo beneficiário'}>
        <form className="grid" onSubmit={(event) => void save(event)}>
          <Field label="Nome"><input value={form.name} required minLength={2} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
          <Field label="Documento"><input value={form.document} required minLength={8} onChange={(event) => setForm({ ...form, document: event.target.value })} /></Field>
          <Field label="Contato"><input value={form.contact} required minLength={8} onChange={(event) => setForm({ ...form, contact: event.target.value })} /></Field>
          <Field label="Nascimento"><input type="date" value={form.birth_date} onChange={(event) => setForm({ ...form, birth_date: event.target.value })} /></Field>
          <Field label="Rua"><input value={form.street} required minLength={5} onChange={(event) => setForm({ ...form, street: event.target.value })} /></Field>
          <Field label="Número"><input value={form.number} onChange={(event) => setForm({ ...form, number: event.target.value })} /></Field>
          <Field label="Bairro"><input value={form.neighborhood} required minLength={2} onChange={(event) => setForm({ ...form, neighborhood: event.target.value })} /></Field>
          <Field label="Complemento"><input value={form.complement} onChange={(event) => setForm({ ...form, complement: event.target.value })} /></Field>
          <Field label="Cidade"><input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></Field>
          <Field label="UF"><input value={form.state} maxLength={2} onChange={(event) => setForm({ ...form, state: event.target.value })} /></Field>
          <Field label="CEP"><input value={form.zip_code} onChange={(event) => setForm({ ...form, zip_code: event.target.value })} /></Field>
          <Field label="Nome da mãe"><input value={form.mother_name} onChange={(event) => setForm({ ...form, mother_name: event.target.value })} /></Field>
          <Field label="Cães"><input type="number" min={0} max={50} value={form.qtd_dogs} onChange={(event) => setForm({ ...form, qtd_dogs: Number(event.target.value) })} /></Field>
          <Field label="Cães castrados"><input type="number" min={0} max={50} value={form.qtd_castred_dogs} onChange={(event) => setForm({ ...form, qtd_castred_dogs: Number(event.target.value) })} /></Field>
          <Field label="Gatos"><input type="number" min={0} max={50} value={form.qtd_cats} onChange={(event) => setForm({ ...form, qtd_cats: Number(event.target.value) })} /></Field>
          <Field label="Gatos castrados"><input type="number" min={0} max={50} value={form.qtd_castred_cats} onChange={(event) => setForm({ ...form, qtd_castred_cats: Number(event.target.value) })} /></Field>
          <Field label="CadÚnico"><input value={form.cadunico_code} onChange={(event) => setForm({ ...form, cadunico_code: event.target.value })} /></Field>
          <Field label="Faixa de renda"><input value={form.income_range} onChange={(event) => setForm({ ...form, income_range: event.target.value })} /></Field>
          <Field label="Como soube"><input value={form.how_did_you_hear} onChange={(event) => setForm({ ...form, how_did_you_hear: event.target.value })} /></Field>
          <Field label="Observações"><input value={form.observations} onChange={(event) => setForm({ ...form, observations: event.target.value })} /></Field>
          <label className="check"><input type="checkbox" checked={form.government_benefit} onChange={(event) => setForm({ ...form, government_benefit: event.target.checked })} /> Benefício governamental</label>
          <label className="check"><input type="checkbox" checked={form.receives_basic_basket} onChange={(event) => setForm({ ...form, receives_basic_basket: event.target.checked })} /> Cesta básica</label>
          <label className="check"><input type="checkbox" checked={form.receives_bpc_loas} onChange={(event) => setForm({ ...form, receives_bpc_loas: event.target.checked })} /> BPC/LOAS</label>
          <div className="actions wide">
            <button type="submit">{form.id ? 'Salvar' : 'Cadastrar'}</button>
            {form.id ? <button type="button" className="ghost" onClick={() => setForm(blank)}>Cancelar</button> : null}
          </div>
        </form>
      </Panel>
      <Panel>
        <div className="row">
          <Field label="Bairro">
            <input value={neighborhood} onChange={(event) => setNeighborhood(event.target.value)} />
          </Field>
          <Field label="Rua">
            <input value={street} onChange={(event) => setStreet(event.target.value)} />
          </Field>
          <button type="button" onClick={() => load(includeOld, neighborhood, street).catch((cause: unknown) => setError(messageOf(cause)))}>Buscar</button>
        </div>
      </Panel>
      <DataTable
        columns={[
          { key: 'name', label: 'Nome' },
          { key: 'document', label: 'Documento' },
          { key: 'neighborhood', label: 'Bairro' },
          { key: 'contact', label: 'Contato' },
          { key: 'actions', label: 'Ações' },
        ]}
        rows={rows.map((row) => ({
          id: row.id,
          cells: {
            name: row.name,
            document: row.document,
            neighborhood: row.neighborhood,
            contact: row.contact,
            actions: (
              <div className="actions">
                <button type="button" className="ghost" onClick={() => edit(row)}>Editar</button>
                <button type="button" className="danger" onClick={() => void remove(row)}>Excluir</button>
              </div>
            ),
          },
        }))}
      />
    </>
  )
}
