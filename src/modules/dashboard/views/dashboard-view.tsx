'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { DataTable, Notice, PageHeader, Pagination, SearchField, type SortState } from '@/shared/components/ui'
import { IconPlus, IconUserPlus } from '@/shared/components/icons'
import { api, messageOf } from '@/shared/lib/client-api'

type Total = { total_amount: number }
type Stock = { current_stock: number }
type Person = { id: number; nome: string; recebido_mes: number }

const PAGE_SIZE = 10

function formatWeight(value: number): string {
  return `${Number(value || 0).toFixed(2).replace('.', ',')} kg`
}

export function DashboardView() {
  const [inputs, setInputs] = useState(0)
  const [outputs, setOutputs] = useState(0)
  const [stock, setStock] = useState(0)
  const [people, setPeople] = useState<Person[]>([])
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortState>({ key: 'nome', order: null })
  const [page, setPage] = useState(1)

  useEffect(() => {
    Promise.all([
      api<Total>('/dashboard/total-inputs-month'),
      api<Total>('/dashboard/total-distributions-month'),
      api<Stock>('/dashboard/current-total-stock'),
      api<[Person[], number]>('/dashboard/beneficiaries'),
    ]).then(([monthInputs, monthOutputs, current, rows]) => {
      setInputs(monthInputs.total_amount)
      setOutputs(monthOutputs.total_amount)
      setStock(current.current_stock)
      setPeople(rows[0])
    }).catch((cause: unknown) => setError(messageOf(cause)))
  }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    const base = term
      ? people.filter(person => person.nome.toLowerCase().includes(term))
      : people
    if (!sort.order) return base
    const multiplier = sort.order === 'ascend' ? 1 : -1
    return [...base].sort((a, b) => {
      if (sort.key === 'recebido') return (a.recebido_mes - b.recebido_mes) * multiplier
      return a.nome.localeCompare(b.nome) * multiplier
    })
  }, [people, search, sort])

  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function handleSearch(value: string) {
    setSearch(value)
    setPage(1)
  }

  function handleSort(key: string) {
    setPage(1)
    setSort(current => {
      if (current.key !== key) return { key, order: 'ascend' }
      if (current.order === 'ascend') return { key, order: 'descend' }
      if (current.order === 'descend') return { key, order: null }
      return { key, order: 'ascend' }
    })
  }

  return (
    <>
      <PageHeader title="Dashboard" />
      {error ? <Notice>{error}</Notice> : null}
      <div className="stack">
        <div className="action-row">
          <Link href="/distributions" className="button primary">
            <IconPlus size={16} />
            Registrar Nova Saída
          </Link>
          <Link href="/inputs" className="button primary">
            <IconPlus size={16} />
            Registrar Nova Entrada
          </Link>
          <Link href="/beneficiaries" className="button">
            <IconUserPlus size={16} />
            Adicionar Novo Beneficiário
          </Link>
        </div>

        <section className="stats-grid">
          <article className="panel page-card stat-card">
            <span className="stat-label">Entrada Total (Mês)</span>
            <strong className="stat-value">{formatWeight(inputs)}</strong>
          </article>
          <article className="panel page-card stat-card">
            <span className="stat-label">Saída Total (Mês)</span>
            <strong className="stat-value">{formatWeight(outputs)}</strong>
          </article>
          <article className="panel page-card stat-card">
            <span className="stat-label">Estoque Atual</span>
            <strong className="stat-value">{formatWeight(stock)}</strong>
          </article>
        </section>

        <section className="panel page-card">
          <h2 className="panel-title">Beneficiários e Controle Mensal</h2>
          <div style={{ marginBottom: 12 }}>
            <SearchField value={search} onChange={handleSearch} placeholder="Buscar por nome de beneficiário..." />
          </div>
          <DataTable
            columns={[
              { key: 'nome', label: 'Nome', sortable: true },
              { key: 'recebido', label: 'Recebido Este Mês', sortable: true },
            ]}
            rows={pageRows.map(person => ({
              id: person.id,
              cells: { nome: person.nome, recebido: formatWeight(person.recebido_mes) },
            }))}
            sort={sort}
            onSort={handleSort}
            empty="Nenhum registro encontrado."
          />
          <Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onChange={setPage} />
        </section>
      </div>
    </>
  )
}
