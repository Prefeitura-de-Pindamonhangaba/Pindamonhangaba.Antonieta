import { expect, it } from 'bun:test'
import { eq } from 'drizzle-orm'
import { beneficiary, distribution } from '@/shared/lib/db/schema'
import { detail, nowStamp, withApp } from './support'

it('creates, reads and deletes a beneficiary', async () => {
  await withApp(async (app) => {
    const id = await app.beneficiary()
    expect((await app.request('GET', `/beneficiary/${id}`)).status).toBe(200)
    expect((await app.request('DELETE', `/beneficiary/${id}`)).status).toBe(200)
    expect((await app.request('GET', `/beneficiary/${id}`)).status).toBe(404)
  })
})

it('rejects an incomplete beneficiary', async () => {
  await withApp(async (app) => {
    expect((await app.request('POST', '/beneficiary', { json: { name: 'A' } })).status).toBe(422)
  })
})

it('hides old beneficiaries unless a gestor or administrator asks for them', async () => {
  await withApp(async (app) => {
    const id = await app.beneficiary()
    await app.db.update(beneficiary).set({ old: true }).where(eq(beneficiary.id, id))
    expect(await app.request('GET', '/beneficiary')).toMatchObject({ body: [[], 0] })
    expect((await app.request('GET', `/beneficiary/${id}`)).status).toBe(404)
    expect((await app.request('GET', '/beneficiary?include_old=true')).body).toEqual([[], 0])

    await app.setRole(2, 'gestor')
    const visible = await app.request('GET', '/beneficiary?include_old=true')
    expect((visible.body as [unknown[], number])[1]).toBe(1)

    await app.setRole(2, 'comum')
    expect((await app.request('GET', '/beneficiary?include_old=1')).body).toEqual([[], 0])
  })
})

it('hides old distributions from the default list', async () => {
  await withApp(async (app) => {
    const stockId = await app.stock()
    const person = await app.beneficiary()
    const created = await app.request('POST', '/distribution', {
      json: { ration_id: stockId, beneficiary_id: person, amount: 1, date: nowStamp() },
    })
    const id = (created.body as { id: number }).id
    await app.db.update(distribution).set({ old: true }).where(eq(distribution.id, id))
    expect(await app.request('GET', '/distribution')).toMatchObject({ body: [[], 0] })
    expect((await app.request('GET', `/distribution/${id}`)).status).toBe(404)
    await app.setRole(2, 'administrador')
    expect((await app.request('GET', '/distribution?include_old=true')).body).toMatchObject({ 1: 1 })
  })
})

it('returns an empty dashboard and the current stock balance', async () => {
  await withApp(async (app) => {
    for (const [path, key] of [
      ['total-inputs-month', 'total_amount'],
      ['total-distributions-month', 'total_amount'],
      ['current-total-stock', 'current_stock'],
    ] as const) {
      const response = await app.request('GET', `/dashboard/${path}`)
      expect(response.status).toBe(200)
      expect((response.body as Record<string, number>)[key]).toBe(0)
    }
    await app.stock(12.5)
    const stock = await app.request('GET', '/dashboard/current-total-stock')
    expect((stock.body as { current_stock: number }).current_stock).toBe(12.5)
  })
})

it('preserves the stock balance when only metadata changes', async () => {
  await withApp(async (app) => {
    const stock = await app.stock(12.5)
    const response = await app.request('PATCH', `/ration-stock/${stock}`, {
      json: { id: stock, name: 'Updated food', description: 'Metadata only' },
    })
    expect(response.status).toBe(200)
    expect(await app.balance(stock)).toBe(12.5)
    expect((response.body as { name: string }).name).toBe('Updated food')
  })
})

it('updates a distribution by the id in the route', async () => {
  await withApp(async (app) => {
    const stock = await app.stock()
    const record = (await app.request('POST', '/distribution', {
      json: { ration_id: stock, beneficiary_id: await app.beneficiary(), amount: 5, date: nowStamp() },
    })).body as { id: number }
    const response = await app.request('PUT', `/distribution/${record.id}`, { json: { ...record, amount: 2.5 } })
    expect(response.status).toBe(200)
    expect(await app.balance(stock)).toBe(97.5)
  })
})

it('rejects a stock update whose body id does not match the route', async () => {
  await withApp(async (app) => {
    const stock = await app.stock()
    const record = (await app.request('GET', `/ration-stock/${stock}`)).body
    const response = await app.request('PUT', `/ration-stock/${stock}`, { json: { ...(record as object), id: 999 } })
    expect(response.status).toBe(400)
    expect(detail(response.body)).toBe('ID da rota não corresponde ao ID do corpo da requisição')
  })
})

it('returns 404 for missing business resources', async () => {
  await withApp(async (app) => {
    for (const path of ['/distribution/999', '/ration-stock/999', '/ration-input/999']) {
      expect((await app.request('GET', path)).status).toBe(404)
      expect((await app.request('DELETE', path)).status).toBe(404)
    }
  })
})

it('filters distributions by beneficiary and inputs by stock', async () => {
  await withApp(async (app) => {
    const person = await app.beneficiary()
    const stock = await app.stock()
    await app.request('POST', '/distribution', {
      json: { ration_id: stock, beneficiary_id: person, amount: 2, date: nowStamp() },
    })
    const byPerson = await app.request('GET', `/distribution/beneficiary/${person}`)
    expect(byPerson.status).toBe(200)
    expect((byPerson.body as [unknown[], number])[1]).toBe(1)
    expect(await app.request('GET', '/distribution/beneficiary/999')).toMatchObject({ body: [[], 0] })

    await app.request('POST', '/ration-input', {
      json: { ration_stock_id: stock, amount: 2, date: nowStamp(), description: 'Donation' },
    })
    const byStock = await app.request('GET', `/ration-input/ration-stock/${stock}`)
    expect((byStock.body as [unknown[], number])[1]).toBe(1)
  })
})

it('searches beneficiaries by neighborhood and street', async () => {
  await withApp(async (app) => {
    await app.beneficiary()
    for (const [field, value] of [['neighborhood', 'Centro'], ['street', 'Test Street']] as const) {
      const response = await app.request('GET', `/beneficiary/search/${field}/${encodeURIComponent(value)}`)
      expect(response.status).toBe(200)
      const body = response.body as { total: number; beneficiaries: unknown[] }
      expect(body.total).toBe(1)
      expect(body.beneficiaries).toHaveLength(1)
    }
  })
})

it('refuses to delete a stock or beneficiary that still has movements', async () => {
  await withApp(async (app) => {
    const stock = await app.stock()
    await app.request('POST', '/ration-input', {
      json: { ration_stock_id: stock, amount: 5, date: nowStamp(), description: 'Donation' },
    })
    const removed = await app.request('DELETE', `/ration-stock/${stock}`)
    expect(removed.status).toBe(409)
    expect(detail(removed.body)).toBe('Ração possui movimentações vinculadas')
    expect(await app.balance(stock)).toBe(105)

    const person = await app.beneficiary()
    await app.request('POST', '/distribution', {
      json: { ration_id: await app.stock(50, 'Distribution ration'), beneficiary_id: person, amount: 5, date: nowStamp() },
    })
    expect((await app.request('DELETE', `/beneficiary/${person}`)).status).toBe(409)
    expect(detail((await app.request('DELETE', `/beneficiary/${person}`)).body)).toBe('Beneficiário possui distribuições vinculadas')
    expect((await app.request('GET', `/beneficiary/${person}`)).status).toBe(200)
  })
})

it('returns a safe conflict when the stock name already exists', async () => {
  await withApp(async (app) => {
    await app.stock()
    const response = await app.request('POST', '/ration-stock', {
      json: { name: 'Test ration', description: 'Test', unit: 'kg', stock: 100 },
    })
    expect(response.status).toBe(409)
    expect(detail(response.body)).toBe('Já existe uma ração com esse nome')
    expect(response.text).not.toContain('INSERT INTO')
  })
})
