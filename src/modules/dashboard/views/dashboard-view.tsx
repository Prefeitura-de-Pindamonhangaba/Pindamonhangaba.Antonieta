'use client'

import { useEffect, useState } from 'react'
import { DataTable, Notice, PageHeader } from '@/shared/components/ui'
import { api, messageOf } from '@/shared/lib/client-api'

type Total = { total_amount: number }
type Stock = { current_stock: number }
type Person = { id: number; nome: string; recebido_mes: number }

export function DashboardView() {
  const [inputs, setInputs] = useState(0)
  const [outputs, setOutputs] = useState(0)
  const [stock, setStock] = useState(0)
  const [people, setPeople] = useState<Person[]>([])
  const [error, setError] = useState('')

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

  return (
    <>
      <PageHeader title="Dashboard" />
      {error ? <Notice>{error}</Notice> : null}
      <section className="stats">
        <article className="stat"><span>Estoque atual</span><strong>{stock}</strong></article>
        <article className="stat"><span>Entradas do mês</span><strong>{inputs}</strong></article>
        <article className="stat"><span>Distribuições do mês</span><strong>{outputs}</strong></article>
      </section>
      <DataTable
        columns={[{ key: 'nome', label: 'Beneficiário' }, { key: 'recebido', label: 'Recebido no mês' }]}
        rows={people.map((person) => ({ id: person.id, cells: { nome: person.nome, recebido: person.recebido_mes } }))}
      />
    </>
  )
}
