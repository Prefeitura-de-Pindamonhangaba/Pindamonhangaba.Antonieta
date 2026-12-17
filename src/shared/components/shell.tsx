'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { api } from '@/shared/lib/client-api'

type SessionUser = { id: number; email: string; full_name: string; role: string }

const links = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/beneficiaries', label: 'Beneficiários' },
  { href: '/distributions', label: 'Distribuições' },
  { href: '/inputs', label: 'Entradas' },
  { href: '/stocks', label: 'Estoques' },
  { href: '/reports', label: 'Relatórios' },
]

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [user, setUser] = useState<SessionUser | null>(null)

  useEffect(() => {
    api<SessionUser>('/auth/me').then(setUser).catch(() => undefined)
  }, [])

  async function logout() {
    await api('/auth/logout', { method: 'POST' })
    window.location.assign('/login')
  }

  return (
    <div className="shell">
      <aside className="sider">
        <div className="brand">
          <Image src="/logo.svg" alt="Projeto Antonieta" width={42} height={42} priority />
          <strong>Antonieta</strong>
        </div>
        <nav>
          {links.map((link) => (
            <Link key={link.href} href={link.href} aria-current={pathname === link.href ? 'page' : undefined}>
              {link.label}
            </Link>
          ))}
          {user?.role === 'administrador' ? (
            <Link href="/admin" aria-current={pathname === '/admin' ? 'page' : undefined}>Administração</Link>
          ) : null}
        </nav>
        <div className="sider-foot">
          <p>{user?.full_name ?? '...'}</p>
          <button type="button" className="ghost" onClick={() => void logout()}>Sair</button>
        </div>
      </aside>
      <main>{children}</main>
    </div>
  )
}
