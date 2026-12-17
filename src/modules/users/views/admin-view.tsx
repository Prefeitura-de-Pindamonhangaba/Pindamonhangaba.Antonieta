'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { DataTable, Field, Notice, PageHeader, Panel } from '@/shared/components/ui'
import { api, messageOf } from '@/shared/lib/client-api'

type User = { id: number; email: string; full_name: string; role: string }
type Audit = { id: number; user_email: string | null; action: string; entity_type: string; entity_id: number | null; created_at: string | null }

const blank = { id: 0, email: '', password: '', full_name: '', role: 'comum' }

export function AdminView() {
  const [users, setUsers] = useState<User[]>([])
  const [logs, setLogs] = useState<Audit[]>([])
  const [form, setForm] = useState(blank)
  const [action, setAction] = useState('')
  const [error, setError] = useState('')
  const [me, setMe] = useState(0)

  const load = useCallback(async (nextAction: string) => {
    const [userPage, meUser, audit] = await Promise.all([
      api<User[]>('/users'),
      api<User>('/auth/me'),
      api<Audit[]>(`/audit/logs${nextAction ? `?action=${encodeURIComponent(nextAction)}` : ''}`),
    ])
    setUsers(userPage)
    setMe(meUser.id)
    setLogs(audit)
  }, [])

  useEffect(() => { load('').catch((cause: unknown) => setError(messageOf(cause))) }, [load])

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      if (form.id) {
        const body: Record<string, string> = { email: form.email, full_name: form.full_name, role: form.role }
        if (form.password) body.password = form.password
        await api(`/users/${form.id}`, { method: 'PUT', body })
      } else {
        await api('/users', { method: 'POST', body: { email: form.email, password: form.password, full_name: form.full_name, role: form.role } })
      }
      setForm(blank)
      await load(action)
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  async function remove(user: User) {
    if (!window.confirm(`Excluir ${user.full_name}?`)) return
    try {
      await api(`/users/${user.id}`, { method: 'DELETE' })
      await load(action)
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  return (
    <>
      <PageHeader title="Administração" />
      {error ? <Notice>{error}</Notice> : null}
      <Panel title={form.id ? 'Editar usuário' : 'Novo usuário'}>
        <form className="grid" onSubmit={(event) => void save(event)}>
          <Field label="Nome"><input value={form.full_name} required onChange={(event) => setForm({ ...form, full_name: event.target.value })} /></Field>
          <Field label="E-mail"><input type="email" value={form.email} required onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field>
          <Field label={form.id ? 'Nova senha' : 'Senha'}><input type="password" value={form.password} required={!form.id} onChange={(event) => setForm({ ...form, password: event.target.value })} /></Field>
          <Field label="Papel">
            <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
              <option value="comum">Comum</option>
              <option value="gestor">Gestor</option>
              <option value="administrador">Administrador</option>
            </select>
          </Field>
          <div className="actions wide">
            <button type="submit">{form.id ? 'Salvar' : 'Cadastrar'}</button>
            {form.id ? <button type="button" className="ghost" onClick={() => setForm(blank)}>Cancelar</button> : null}
          </div>
        </form>
      </Panel>
      <DataTable
        columns={[{ key: 'name', label: 'Nome' }, { key: 'email', label: 'E-mail' }, { key: 'role', label: 'Papel' }, { key: 'actions', label: 'Ações' }]}
        rows={users.map((user) => ({
          id: user.id,
          cells: {
            name: user.full_name,
            email: user.email,
            role: user.role,
            actions: (
              <div className="actions">
                <button type="button" className="ghost" onClick={() => setForm({ ...user, password: '' })}>Editar</button>
                {user.id === me ? null : <button type="button" className="danger" onClick={() => void remove(user)}>Excluir</button>}
              </div>
            ),
          },
        }))}
      />
      <Panel title="Auditoria">
        <div className="row">
          <Field label="Ação">
            <input value={action} onChange={(event) => setAction(event.target.value)} />
          </Field>
          <button type="button" onClick={() => load(action).catch((cause: unknown) => setError(messageOf(cause)))}>Filtrar</button>
        </div>
      </Panel>
      <DataTable
        columns={[{ key: 'when', label: 'Quando' }, { key: 'who', label: 'Usuário' }, { key: 'action', label: 'Ação' }, { key: 'entity', label: 'Entidade' }]}
        rows={logs.map((log) => ({
          id: log.id,
          cells: { when: log.created_at ?? '', who: log.user_email ?? '', action: log.action, entity: `${log.entity_type} ${log.entity_id ?? ''}` },
        }))}
      />
    </>
  )
}
