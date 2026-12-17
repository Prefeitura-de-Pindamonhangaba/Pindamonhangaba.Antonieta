import postgres from 'postgres'
import { SCHEMA_SQL } from '../src/shared/lib/db/schema-sql'
import { readEnv } from '../src/shared/lib/env'

const sql = postgres(readEnv().databaseUrl)
const statements = SCHEMA_SQL.split(';').map((statement) => statement.trim()).filter(Boolean)
for (const statement of statements) await sql.unsafe(statement)
await sql.end()
console.log('Estrutura conferida. Tabelas existentes foram preservadas.')
