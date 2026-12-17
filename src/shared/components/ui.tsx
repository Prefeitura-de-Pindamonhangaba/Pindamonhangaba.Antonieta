'use client'

import type { ReactNode } from 'react'

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      <div className="page-actions">{children}</div>
    </header>
  )
}

export function Notice({ children }: { children: string }) {
  return <p className="notice" role="alert">{children}</p>
}

export function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="panel">
      {title ? <h2>{title}</h2> : null}
      {children}
    </section>
  )
}

export function DataTable({ columns, rows, empty = 'Nenhum registro encontrado.' }: {
  columns: Array<{ key: string; label: string }>
  rows: Array<{ id: string | number; cells: Record<string, ReactNode> }>
  empty?: string
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={columns.length}>{empty}</td></tr>
          ) : rows.map((row) => (
            <tr key={row.id}>{columns.map((column) => <td key={column.key}>{row.cells[column.key]}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}
