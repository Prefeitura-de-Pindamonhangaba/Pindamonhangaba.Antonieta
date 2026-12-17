'use client'

import Image from 'next/image'
import { useState, type FormEvent } from 'react'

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
      <form className="login-card" onSubmit={(event) => void submit(event)}>
        <Image src="/logo.svg" alt="Projeto Antonieta" width={72} height={72} priority />
        <h1>Projeto Antonieta</h1>
        <p>Controle de distribuição de ração de Pindamonhangaba.</p>
        {error ? <p className="notice" role="alert">{error}</p> : null}
        <label className="field">
          <span>E-mail</span>
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label className="field" style={{ marginTop: 12 }}>
          <span>Senha</span>
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <button type="submit" disabled={pending} style={{ marginTop: 16, width: '100%' }}>
          {pending ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
    </main>
  )
}
