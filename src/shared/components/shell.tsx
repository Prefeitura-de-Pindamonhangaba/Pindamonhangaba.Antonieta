'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { api } from '@/shared/lib/client-api'
import {
  BarChartOutlined,
  DashboardOutlined,
  GiftOutlined,
  InboxOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SettingOutlined,
  StockOutlined,
  UserOutlined,
} from './icons'

type SessionUser = { id: number; email: string; full_name: string; role: string }

const links = [
  { href: '/dashboard', label: 'Dashboard', Icon: DashboardOutlined },
  { href: '/beneficiaries', label: 'Beneficiários', Icon: UserOutlined },
  { href: '/distributions', label: 'Distribuições', Icon: GiftOutlined },
  { href: '/inputs', label: 'Entradas', Icon: InboxOutlined },
  { href: '/stocks', label: 'Estoques', Icon: StockOutlined },
  { href: '/reports', label: 'Relatórios', Icon: BarChartOutlined },
]

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [user, setUser] = useState<SessionUser | null>(null)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    api<SessionUser>('/auth/me').then(setUser).catch(() => undefined)
  }, [])

  async function logout() {
    await api('/auth/logout', { method: 'POST' })
    window.location.assign('/login')
  }

  const items = user?.role === 'administrador'
    ? [...links, { href: '/admin', label: 'Administração', Icon: SettingOutlined }]
    : links

  return (
    <div className="shell">
      <aside className={`sider${collapsed ? ' collapsed' : ''}`}>
        <div className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="Projeto Antonieta" className="brand-logo" />
        </div>
        <div className="menu-wrap">
          <nav className="nav-main">
            {items.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                className="nav-item"
                aria-current={pathname === href ? 'page' : undefined}
                title={collapsed ? label : undefined}
              >
                <Icon size={16} />
                <span className="nav-label">{label}</span>
              </Link>
            ))}
          </nav>
          <div className="nav-foot">
            <button type="button" className="nav-item" onClick={() => void logout()} title={collapsed ? 'Sair' : undefined}>
              <LogoutOutlined size={16} />
              <span className="nav-label">Sair</span>
            </button>
          </div>
        </div>
        <button
          type="button"
          className="collapse-trigger"
          aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
          onClick={() => setCollapsed(value => !value)}
        >
          {collapsed ? <MenuUnfoldOutlined size={12} /> : <MenuFoldOutlined size={12} />}
        </button>
      </aside>
      <div className="content">
        <div className="page-wrapper">{children}</div>
      </div>
    </div>
  )
}
