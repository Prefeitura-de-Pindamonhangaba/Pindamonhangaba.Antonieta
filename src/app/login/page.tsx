'use client'

import { useState, type FormEvent } from 'react'
import { LockOutlined, MailOutlined } from '@/shared/components/icons'

export default function LoginPage() {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const body = new URLSearchParams({
      grant_type: 'password',
      username: String(form.get('email') ?? ''),
      password: String(form.get('password') ?? ''),
    })
    const response = await fetch('/api/auth/token', { method: 'POST', body, credentials: 'same-origin' })
    setPending(false)
    if (!response.ok) {
      const payload = await response.json().catch(() => null) as { detail?: string } | null
      setError(payload?.detail ?? 'Não foi possível entrar')
      return
    }
    window.location.assign('/dashboard')
  }

  return (
    <main className="login-screen">
      <div className="login-stack">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="Projeto Antonieta" className="login-logo" />
        <form className="login-card" onSubmit={(event) => void submit(event)}>
          <label className="field">
            <span>E-mail<span className="required">*</span></span>
            <div className="input-icon">
              <MailOutlined size={14} />
              <input name="email" type="email" autoComplete="username" placeholder="Digite seu e-mail" required />
            </div>
          </label>
          <label className="field">
            <span>Senha<span className="required">*</span></span>
            <div className="input-icon">
              <LockOutlined size={14} />
              <input name="password" type="password" autoComplete="current-password" placeholder="Digite sua senha" required />
            </div>
          </label>
          {error ? <p className="notice" role="alert">{error}</p> : null}
          <button type="submit" className="block" disabled={pending}>
            {pending ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </div>
    </main>
  )
}
