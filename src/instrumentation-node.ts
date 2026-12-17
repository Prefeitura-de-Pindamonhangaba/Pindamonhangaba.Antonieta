import { hashPassword } from '@/shared/lib/auth/password'
import postgres from 'postgres'
import { SCHEMA_SQL } from '@/shared/lib/db/schema-sql'

const localAdmin = {
  email: 'admin@antonieta.local',
  password: 'antonieta',
  fullName: 'Administrador',
}

export async function ensureSchema(): Promise<void> {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL ausente')
  const sql = postgres(url, { max: 1 })
  try {
    await waitForDatabase(sql)
    for (const statement of SCHEMA_SQL.split(';').map((item) => item.trim()).filter(Boolean)) {
      await sql.unsafe(statement)
    }
    const [row] = await sql<{ count: number }[]>`select count(*)::int as count from users`
    if (Number(row?.count ?? 0) > 0) return
    const hash = await hashPassword(localAdmin.password)
    await sql`
      insert into users (email, hashed_password, full_name, role)
      values (${localAdmin.email}, ${hash}, ${localAdmin.fullName}, 'administrador')
    `
    console.log(`Banco sem usuários. Entrada local: ${localAdmin.email} / ${localAdmin.password}`)
  } finally {
    await sql.end({ timeout: 5 })
  }
}

async function waitForDatabase(sql: postgres.Sql): Promise<void> {
  let lastError: unknown
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    try {
      await sql`select 1`
      return
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }
  throw lastError
}
