'use client'

import type { ReactNode } from 'react'
import { IconChevronLeft, IconChevronRight, IconSearch } from './icons'

export function PageHeader({ title }: { title: string }) {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      <hr className="divider" />
    </header>
  )
}

export function Notice({ children }: { children: string }) {
  return <p className="notice" role="alert">{children}</p>
}

export function Panel({ title, className, children }: { title?: string; className?: string; children: ReactNode }) {
  return (
    <section className={['panel', 'page-card', className].filter(Boolean).join(' ')}>
      {title ? <h2 className="panel-title">{title}</h2> : null}
      {children}
    </section>
  )
}

export type SortOrder = 'ascend' | 'descend' | null
export type SortState = { key: string; order: SortOrder }

function SortArrow({ up, active }: { up: boolean; active: boolean }) {
  return (
    <svg className={`sort-arrow${active ? ' active' : ''}`} width="8" height="5" viewBox="0 0 8 5" aria-hidden="true">
      <path
        d={up ? 'M1 4 4 1l3 3' : 'M1 1l3 3 3-3'}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function DataTable({ columns, rows, empty = 'Nenhum registro encontrado.', sort, onSort }: {
  columns: Array<{ key: string; label: string; sortable?: boolean }>
  rows: Array<{ id: string | number; cells: Record<string, ReactNode>; className?: string }>
  empty?: string
  sort?: SortState
  onSort?: (key: string) => void
}) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key}>
                {column.sortable && onSort ? (
                  <div
                    className="th-sort"
                    role="button"
                    tabIndex={0}
                    onClick={() => onSort(column.key)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        onSort(column.key)
                      }
                    }}
                  >
                    <span>{column.label}</span>
                    <span className="sort-arrows" aria-hidden="true">
                      <SortArrow up active={sort?.key === column.key && sort.order === 'ascend'} />
                      <SortArrow up={false} active={sort?.key === column.key && sort.order === 'descend'} />
                    </span>
                  </div>
                ) : column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={columns.length} className="empty-cell">{empty}</td></tr>
          ) : rows.map((row) => (
            <tr key={row.id} className={row.className}>
              {columns.map((column) => <td key={column.key}>{row.cells[column.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Pagination({ page, pageSize, total, onChange }: {
  page: number
  pageSize: number
  total: number
  onChange: (page: number) => void
}) {
  if (total <= 0) return null
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1)
  return (
    <nav className="pagination" aria-label="Paginação">
      <button type="button" aria-label="Página anterior" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <IconChevronLeft size={14} />
      </button>
      {pages.map((item) => (
        <button
          key={item}
          type="button"
          className={item === page ? 'active' : undefined}
          aria-current={item === page ? 'page' : undefined}
          onClick={() => onChange(item)}
        >
          {item}
        </button>
      ))}
      <button type="button" aria-label="Próxima página" disabled={page >= pageCount} onClick={() => onChange(page + 1)}>
        <IconChevronRight size={14} />
      </button>
    </nav>
  )
}

export function Field({ label, required, wide, children }: {
  label: string
  required?: boolean
  wide?: boolean
  children: ReactNode
}) {
  return (
    <label className={['field', wide ? 'wide' : ''].filter(Boolean).join(' ')}>
      <span>{label}{required ? <span className="required">*</span> : null}</span>
      {children}
    </label>
  )
}

export function SearchField({ value, onChange, placeholder = 'Buscar...' }: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <div className="search-field">
      <IconSearch size={16} />
      <input value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
      {value ? (
        <button type="button" className="search-clear" aria-label="Limpar busca" onClick={() => onChange('')}>
          ×
        </button>
      ) : null}
    </div>
  )
}
