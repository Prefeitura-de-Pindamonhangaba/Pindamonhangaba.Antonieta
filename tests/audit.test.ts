import { expect, it } from 'bun:test'
import { eq } from 'drizzle-orm'
import { recordChange } from '@/modules/audit/services/audit-service'
import { createInput } from '@/modules/ration-inputs/service'
import { runWithDatabase } from '@/shared/lib/db/client'
import { auditLogs } from '@/shared/lib/db/schema'
import { nowStamp, withApp } from './support'

it('records the actor and the changed fields without personal values', async () => {
  await withApp(async (app) => {
    await app.stock()
    const person = await app.beneficiary()
    const record = (await app.request('GET', `/beneficiary/${person}`)).body as Record<string, unknown>
    const updated = await app.request('PUT', '/beneficiary', { json: { ...record, name: 'Changed person' } })
    expect(updated.status).toBe(200)
    expect((await app.request('DELETE', `/beneficiary/${person}`)).status).toBe(200)

    const logs = await app.db.select().from(auditLogs)
    const actions = new Set(logs.map((row) => `${row.entityType}:${row.action}`))
    for (const action of ['RationStock:CREATE', 'Beneficiary:CREATE', 'Beneficiary:UPDATE', 'Beneficiary:DELETE']) {
      expect(actions.has(action)).toBe(true)
    }
    expect(logs.every((row) => row.userId === 2)).toBe(true)
    expect(logs.every((row) => Boolean(row.ipAddress))).toBe(true)
    const serialized = JSON.stringify(logs.map((row) => row.changes))
    expect(serialized).not.toContain('12345678900')
    expect(serialized).not.toContain('Changed person')
    expect(serialized).not.toContain('Test Person')
  })
})

it('audits stock movements through create, update and delete', async () => {
  await withApp(async (app) => {
    const stock = await app.stock()
    const person = await app.beneficiary()
    const date = nowStamp()
    const created = await app.request('POST', '/ration-input', {
      json: { ration_stock_id: stock, amount: 5, date, description: 'Donation' },
    })
    const inputId = (created.body as { id: number }).id
    await app.request('PUT', `/ration-input/${inputId}`, {
      json: { id: inputId, ration_stock_id: stock, amount: 6, date, description: 'Donation' },
    })
    await app.request('DELETE', `/ration-input/${inputId}`)
    const distribution = await app.request('POST', '/distribution', {
      json: { ration_id: stock, beneficiary_id: person, amount: 3, date },
    })
    const distributionId = (distribution.body as { id: number }).id
    const current = distribution.body as Record<string, unknown>
    await app.request('PUT', `/distribution/${distributionId}`, { json: { ...current, amount: 2 } })
    await app.request('DELETE', `/distribution/${distributionId}`)

    for (const entity of ['RationInput', 'Distribution']) {
      const rows = await app.db.select().from(auditLogs).where(eq(auditLogs.entityType, entity))
      expect(new Set(rows.map((row) => row.action))).toEqual(new Set(['CREATE', 'UPDATE', 'DELETE']))
    }
  })
})

it('rolls back the stock movement when the audit record fails', async () => {
  await withApp(async (app) => {
    const stock = await app.stock()
    const actor = { id: 2, email: 'user@example.com', fullName: 'User', role: 'comum' }
    await expect(runWithDatabase(app.db, () => createInput(
      { ration_stock_id: stock, amount: 5, date: '2026-01-15 10:00:00', description: 'Donation' },
      actor,
      { ip: '127.0.0.1', userAgent: 'test' },
      async () => { throw new Error('Audit unavailable') },
    ))).rejects.toThrow('Audit unavailable')
    expect(await app.balance(stock)).toBe(100)
    expect(await app.request('GET', '/ration-input')).toMatchObject({ body: [[], 0] })
    expect(recordChange).toBeTypeOf('function')
  })
})
