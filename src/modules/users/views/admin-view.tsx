'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { DataTable, Field, Notice, PageHeader, SearchField } from '@/shared/components/ui'
import { IconEdit, IconPlus, IconTrash } from '@/shared/components/icons'
import { api, messageOf } from '@/shared/lib/client-api'

type User = { id: number; email: string; full_name: string; role: string }
type Audit = { id: number; user_email: string | null; action: string; entity_type: string; entity_id: number | null; created_at: string | null }

const blank = { id: 0, email: '', password: '', full_name: '', role: 'comum' }

const roleLabel: Record<string, string> = {
  comum: 'Comum',
  gestor: 'Gestor',
  administrador: 'Administrador',
}

function formatDateTime(value: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export function AdminView() {
  const [users, setUsers] = useState<User[]>([])
  const [logs, setLogs] = useState<Audit[]>([])
  const [form, setForm] = useState(blank)
  const [action, setAction] = useState('')
  const [error, setError] = useState('')
  const [me, setMe] = useState(0)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)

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

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return users
    return users.filter(user => [user.full_name, user.email].some(value => value.toLowerCase().includes(term)))
  }, [users, search])

  function startNew() {
    setForm(blank)
    setShowForm(true)
  }

  function edit(user: User) {
    setForm({ ...user, password: '' })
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
        const body: Record<string, string> = { email: form.email, full_name: form.full_name, role: form.role }
        if (form.password) body.password = form.password
        await api(`/users/${form.id}`, { method: 'PUT', body })
      } else {
        await api('/users', { method: 'POST', body: { email: form.email, password: form.password, full_name: form.full_name, role: form.role } })
      }
      cancelForm()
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
      <div className="toolbar">
        <div className="toolbar-left">
          <SearchField value={search} onChange={setSearch} placeholder="Buscar por nome ou e-mail..." />
        </div>
        <div className="toolbar-right">
          <button type="button" className="primary" onClick={startNew}>
            <IconPlus size={16} />
            Adicionar Novo Usuário
          </button>
        </div>
      </div>

      {showForm ? (
        <section className="panel page-card">
          <h2 className="panel-title">{form.id ? 'Editar usuário' : 'Adicionar Novo Usuário'}</h2>
          <form className="grid" onSubmit={(event) => void save(event)}>
            <Field label="Nome" required><input value={form.full_name} required onChange={(event) => setForm({ ...form, full_name: event.target.value })} /></Field>
            <Field label="E-mail" required><input type="email" value={form.email} required onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field>
            <Field label={form.id ? 'Nova senha' : 'Senha'} required={!form.id}><input type="password" value={form.password} required={!form.id} onChange={(event) => setForm({ ...form, password: event.target.value })} /></Field>
            <Field label="Nível de Acesso" required>
              <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
                <option value="comum">Comum</option>
                <option value="gestor">Gestor</option>
                <option value="administrador">Administrador</option>
              </select>
            </Field>
            <div className="actions wide">
              <button type="submit">{form.id ? 'Salvar' : 'Cadastrar'}</button>
              <button type="button" className="ghost" onClick={cancelForm}>Cancelar</button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="panel page-card">
        <h2 className="panel-title">Usuários</h2>
        <DataTable
          columns={[
            { key: 'name', label: 'Usuário' },
            { key: 'email', label: 'E-mail' },
            { key: 'role', label: 'Nível de Acesso' },
            { key: 'actions', label: 'Ações' },
          ]}
          rows={filteredUsers.map((user) => ({
            id: user.id,
            cells: {
              name: user.full_name,
              email: user.email,
              role: roleLabel[user.role] ?? user.role,
              actions: (
                <div className="table-actions">
                  <button type="button" className="icon-btn" title="Editar" aria-label={`Editar ${user.full_name}`} onClick={() => edit(user)}>
                    <IconEdit size={18} />
                  </button>
                  {user.id === me ? null : (
                    <button type="button" className="icon-btn danger-text" title="Excluir" aria-label={`Excluir ${user.full_name}`} onClick={() => void remove(user)}>
                      <IconTrash size={18} />
                    </button>
                  )}
                </div>
              ),
            },
          }))}
          empty="Nenhum registro encontrado."
        />
      </section>

      <section className="panel page-card">
        <h2 className="panel-title">Auditoria</h2>
        <div className="row" style={{ marginBottom: 16 }}>
          <div style={{ width: 260 }}>
            <Field label="Ação">
              <input value={action} onChange={(event) => setAction(event.target.value)} />
            </Field>
          </div>
          <button type="button" style={{ marginTop: 26 }} onClick={() => load(action).catch((cause: unknown) => setError(messageOf(cause)))}>
            Filtrar
          </button>
        </div>
        <DataTable
          columns={[{ key: 'when', label: 'Quando' }, { key: 'who', label: 'Usuário' }, { key: 'action', label: 'Ação' }, { key: 'entity', label: 'Entidade' }]}
          rows={logs.map((log) => ({
            id: log.id,
            cells: {
              when: formatDateTime(log.created_at),
              who: log.user_email ?? '',
              action: log.action,
              entity: `${log.entity_type} ${log.entity_id ?? ''}`,
            },
          }))}
          empty="Nenhum registro encontrado."
        />
      </section>
    </>
  )
}
