import { expect, it } from 'bun:test'
import { eq } from 'drizzle-orm'
import { verifyPassword } from '@/shared/lib/auth/password'
import { signToken } from '@/shared/lib/auth/token'
import { auditLogs, users } from '@/shared/lib/db/schema'
import { detail, withApp, type ApiResult, type App } from './support'

async function login(app: App, password = 'TestPassword123!'): Promise<ApiResult> {
  return app.request('POST', '/auth/token', {
    auth: 'none',
    form: { grant_type: 'password', username: 'user@example.com', password },
  })
}

it('returns a usable token without the password hash', async () => {
  await withApp(async (app) => {
    const response = await login(app)
    expect(response.status).toBe(200)
    const body = response.body as { access_token: string; user: Record<string, unknown> }
    expect(body.user.hashed_password).toBeUndefined()
    expect((await app.request('GET', '/auth/me', { auth: 'none' })).status).toBe(401)
    const authed = await app.request('GET', '/auth/me')
    expect(authed.status).toBe(200)
    expect((authed.body as { email: string }).email).toBe('user@example.com')
    expect(body.access_token.length).toBeGreaterThan(10)
    expect(response.headers.get('set-cookie') ?? '').not.toContain('Secure')
  })
})

it('rejects a wrong password', async () => {
  await withApp(async (app) => {
    const response = await login(app, 'wrong')
    expect(response.status).toBe(401)
    expect(detail(response.body)).toBe('Email ou senha incorretos')
    expect(response.headers.get('www-authenticate')).toBe('Bearer')
  })
})

it('records a successful login without the password', async () => {
  await withApp(async (app) => {
    expect((await login(app)).status).toBe(200)
    const [log] = await app.db.select().from(auditLogs).where(eq(auditLogs.action, 'LOGIN_SUCCESS'))
    expect(log?.userId).toBe(2)
    expect(JSON.stringify(log?.changes)).not.toContain('TestPassword123!')
  })
})

it('refreshes a usable token', async () => {
  await withApp(async (app) => {
    const response = await app.request('POST', '/auth/refresh')
    expect(response.status).toBe(200)
    const token = (response.body as { access_token: string }).access_token
    const me = await app.request('GET', '/auth/me', { auth: 'none', token })
    expect(me.status).toBe(200)
  })
})

it('rejects a token after the user is removed', async () => {
  await withApp(async (app) => {
    await app.db.delete(users).where(eq(users.id, 2))
    expect((await app.request('GET', '/auth/me')).status).toBe(401)
  })
})

it('reads the administrator permission from the current database role', async () => {
  await withApp(async (app) => {
    await app.setRole(1, 'comum')
    expect((await app.request('GET', '/users', { auth: 'admin' })).status).toBe(403)
  })
})

it('lets an administrator manage users and audit records', async () => {
  await withApp(async (app) => {
    const created = await app.request('POST', '/users', {
      auth: 'admin',
      json: { email: 'new@example.com', password: 'NewPassword123!', full_name: 'New User' },
    })
    expect(created.status).toBe(200)
    const body = created.body as { id: number; hashed_password?: string }
    expect(body.hashed_password).toBeUndefined()
    const [stored] = await app.db.select().from(users).where(eq(users.id, body.id))
    expect(stored?.hashedPassword).not.toBe('NewPassword123!')
    expect(await verifyPassword('NewPassword123!', stored?.hashedPassword ?? '')).toBe(true)
    expect((await app.db.select().from(auditLogs).where(eq(auditLogs.action, 'CREATE'))).length).toBe(1)

    expect((await app.request('POST', '/users', {
      auth: 'admin',
      json: { email: 'new@example.com', password: 'NewPassword123!', full_name: 'New User' },
    })).status).toBe(400)
    expect((await app.request('GET', '/audit/logs')).status).toBe(403)
    expect(detail((await app.request('GET', '/audit/logs')).body)).toBe('Acesso negado. Apenas administradores podem acessar os logs de auditoria.')
    expect((await app.request('GET', '/users')).status).toBe(403)
    expect(detail((await app.request('GET', '/users')).body)).toBe('Acesso negado. Apenas administradores podem gerenciar usuários.')

    const updated = await app.request('PUT', '/users/2', { auth: 'admin', json: { full_name: 'Updated', role: 'administrador' } })
    expect(updated.status).toBe(200)
    expect((updated.body as { role: string }).role).toBe('administrador')
    const [change] = await app.db.select().from(auditLogs).where(eq(auditLogs.action, 'UPDATE'))
    expect((change?.changes as { role: { old: string } }).role.old).toBe('comum')

    expect((await app.request('DELETE', '/users/1', { auth: 'admin' })).status).toBe(400)
    expect(detail((await app.request('DELETE', '/users/1', { auth: 'admin' })).body)).toBe('Você não pode deletar seu próprio usuário')
    expect((await app.request('DELETE', '/users/2', { auth: 'admin' })).status).toBe(204)
    expect((await app.request('GET', '/users/2', { auth: 'admin' })).status).toBe(404)
    expect((await app.request('GET', '/users/999', { auth: 'admin' })).status).toBe(404)
    expect((await app.request('PUT', '/users/1', { auth: 'admin', json: { role: 'superadmin' } })).status).toBe(422)
    const logs = await app.request('GET', '/audit/logs?action=CREATE', { auth: 'admin' })
    expect(logs.status).toBe(200)
    expect(logs.body).toHaveLength(1)
    expect((logs.body as Array<{ action: string }>)[0]?.action).toBe('CREATE')
  })
})

it('rejects an expired token', async () => {
  await withApp(async (app) => {
    const expired = await signToken('user@example.com', -30)
    const response = await app.request('GET', '/auth/me', { auth: 'none', token: expired })
    expect(response.status).toBe(401)
    expect(response.headers.get('www-authenticate')).toBe('Bearer')
  })
})
