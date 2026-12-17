import { AsyncLocalStorage } from 'node:async_hooks'
import { drizzle as drizzlePglite, type PgliteDatabase } from 'drizzle-orm/pglite'
import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { schema } from './schema'

export type Database = PgliteDatabase<typeof schema>

const storage = new AsyncLocalStorage<Database>()
let production: Database | undefined

export function getDb(): Database {
  const scoped = storage.getStore()
  if (scoped) return scoped
  if (process.env.NODE_ENV === 'test') throw new Error('Banco de testes não definido')
  if (!production) {
    const url = process.env.DATABASE_URL
    if (!url) throw new Error('DATABASE_URL ausente')
    production = drizzlePostgres(postgres(url), { schema }) as unknown as Database
  }
  return production
}

export function runWithDatabase<T>(db: Database, fn: () => T): T {
  return storage.run(db, fn)
}

export { drizzlePglite }
