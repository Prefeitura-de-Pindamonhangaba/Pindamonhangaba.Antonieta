import { PGlite } from '@electric-sql/pglite'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { handle } from '@/modules/api/dispatch'
import { hashPassword } from '@/shared/lib/auth/password'
import { signToken } from '@/shared/lib/auth/token'
import { runWithDatabase } from '@/shared/lib/db/client'
import { auditLogs, users } from '@/shared/lib/db/schema'
import { SCHEMA_SQL } from '@/shared/lib/db/schema-sql'
import { schema } from '@/shared/lib/db/schema'

const password = 'TestPassword123!'
let hashed: Promise<string> | undefined

export type ApiResult = {
  status: number
  body: unknown
  text: string
  buffer: Uint8Array
  headers: Headers
}

export async function createApp() {
  const client = new PGlite()
  const db = drizzle(client, { schema })
  await client.exec(SCHEMA_SQL)
  hashed ??= hashPassword(password)
  const passwordHash = await hashed
  await db.insert(users).values([
    { id: 1, email: 'admin@example.com', fullName: 'Admin', role: 'administrador', hashedPassword: passwordHash },
    { id: 2, email: 'user@example.com', fullName: 'User', role: 'comum', hashedPassword: passwordHash },
  ])
  await client.exec(`SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT MAX(id) FROM users))`)
  const adminToken = await signToken('admin@example.com')
  const userToken = await signToken('user@example.com')

  async function request(method: string, path: string, options: { json?: unknown; form?: Record<string, string>; auth?: 'none' | 'user' | 'admin'; token?: string } = {}): Promise<ApiResult> {
    const headers = new Headers()
    let body: BodyInit | undefined
    if (options.json !== undefined) {
      headers.set('content-type', 'application/json')
      body = JSON.stringify(options.json)
    }
    if (options.form) {
      headers.set('content-type', 'application/x-www-form-urlencoded')
      body = new URLSearchParams(options.form)
    }
    const auth = options.auth ?? 'user'
    if (options.token) headers.set('authorization', `Bearer ${options.token}`)
    else if (auth !== 'none') headers.set('authorization', `Bearer ${auth === 'admin' ? adminToken : userToken}`)
    const response = await runWithDatabase(db, () => handle(new Request(`http://localhost/api${path}`, { method, headers, body })))
    const buffer = new Uint8Array(await response.arrayBuffer())
    const text = new TextDecoder().decode(buffer)
    let parsed: unknown = text
    if (text) {
      try { parsed = JSON.parse(text) } catch { parsed = text }
    } else {
      parsed = null
    }
    return { status: response.status, body: parsed, text, buffer, headers: response.headers }
  }

  return {
    db,
    password,
    adminToken,
    userToken,
    request,
    async stock(amount = 100, name = 'Test ration') {
      const response = await request('POST', '/ration-stock', { json: { name, description: 'Test', unit: 'kg', stock: amount } })
      if (response.status !== 200) throw new Error(response.text)
      return (response.body as { id: number }).id
    },
    async beneficiary() {
      const response = await request('POST', '/beneficiary', {
        json: { name: 'Test Person', document: '12345678900', contact: '12999999999', street: 'Test Street', neighborhood: 'Centro' },
      })
      if (response.status !== 200) throw new Error(response.text)
      return (response.body as { id: number }).id
    },
    async balance(id: number) {
      const response = await request('GET', `/ration-stock/${id}`)
      if (response.status !== 200) throw new Error(response.text)
      return (response.body as { stock: number }).stock
    },
    async logs() {
      return db.select().from(auditLogs)
    },
    async setRole(id: number, role: string) {
      await db.update(users).set({ role }).where(eq(users.id, id))
    },
    async close() {
      await client.close()
    },
  }
}

export function detail(body: unknown): string {
  return typeof body === 'object' && body && 'detail' in body ? String((body as { detail: unknown }).detail) : ''
}

export type App = Awaited<ReturnType<typeof createApp>>

export async function withApp(run: (app: App) => Promise<void>): Promise<void> {
  const app = await createApp()
  try {
    await run(app)
  } finally {
    await app.close()
  }
}

export function nowStamp(): string {
  return new Date().toISOString()
}
