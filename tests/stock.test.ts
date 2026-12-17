import { expect, it } from 'bun:test'
import { detail, nowStamp, withApp, type App } from './support'

async function pair(app: App) {
  const first = await app.stock(100)
  const secondResponse = await app.request('POST', '/ration-stock', {
    json: { name: 'Second ration', description: 'Test', unit: 'kg', stock: 20 },
  })
  expect(secondResponse.status).toBe(200)
  const second = (secondResponse.body as { id: number }).id
  const person = await app.beneficiary()
  const date = nowStamp()
  return { first, second, person, date }
}

async function createInput(app: App, stockId: number, amount: number, date: string) {
  const response = await app.request('POST', '/ration-input', {
    json: { ration_stock_id: stockId, amount, date, description: 'Donation' },
  })
  expect(response.status).toBe(200)
  return response.body as { id: number; amount: number; date: string; description: string; ration_stock_id: number }
}

async function createDistribution(app: App, stockId: number, person: number, amount: number, date: string) {
  const response = await app.request('POST', '/distribution', {
    json: { ration_id: stockId, beneficiary_id: person, amount, date, observations: 'Keep this' },
  })
  expect(response.status).toBe(200)
  return response.body as { id: number; ration_id: number; beneficiary_id: number; amount: number; date: string; observations: string }
}

it('moves an entire input between stocks', async () => {
  await withApp(async (app) => {
    const { first, second, date } = await pair(app)
    const record = await createInput(app, first, 10, date)
    const response = await app.request('PUT', `/ration-input/${record.id}`, {
      json: { ...record, ration_stock_id: second, amount: 15.5 },
    })
    expect(response.status).toBe(200)
    expect(await app.balance(first)).toBe(100)
    expect(await app.balance(second)).toBe(35.5)
  })
})

it('refuses to delete an input that would make stock negative', async () => {
  await withApp(async (app) => {
    const { first, person, date } = await pair(app)
    const record = await createInput(app, first, 10, date)
    await createDistribution(app, first, person, 110, date)
    const response = await app.request('DELETE', `/ration-input/${record.id}`)
    expect(response.status).toBe(400)
    expect(detail(response.body)).toBe('Estoque insuficiente')
    expect(await app.balance(first)).toBe(0)
    expect((await app.request('GET', `/ration-input/${record.id}`)).status).toBe(200)
  })
})

it('refuses to decrease an input below what was already consumed', async () => {
  await withApp(async (app) => {
    const { first, person, date } = await pair(app)
    const record = await createInput(app, first, 10, date)
    await createDistribution(app, first, person, 110, date)
    const response = await app.request('PUT', `/ration-input/${record.id}`, { json: { ...record, amount: 5 } })
    expect(response.status).toBe(400)
    expect(await app.balance(first)).toBe(0)
  })
})

it('rolls back an input moved to a missing stock', async () => {
  await withApp(async (app) => {
    const { first, date } = await pair(app)
    const record = await createInput(app, first, 10, date)
    const response = await app.request('PUT', `/ration-input/${record.id}`, { json: { ...record, ration_stock_id: 999 } })
    expect(response.status).toBe(404)
    expect(await app.balance(first)).toBe(110)
  })
})

it('restores the old stock and debits the new one when a distribution changes ration', async () => {
  await withApp(async (app) => {
    const { first, second, person, date } = await pair(app)
    const record = await createDistribution(app, first, person, 10, date)
    const response = await app.request('PUT', '/distribution', { json: { ...record, ration_id: second, amount: 12 } })
    expect(response.status).toBe(200)
    expect(await app.balance(first)).toBe(100)
    expect(await app.balance(second)).toBe(8)
  })
})

it('rolls back a distribution change when the new stock is insufficient', async () => {
  await withApp(async (app) => {
    const { first, second, person, date } = await pair(app)
    const record = await createDistribution(app, first, person, 10, date)
    const response = await app.request('PUT', '/distribution', { json: { ...record, ration_id: second, amount: 30 } })
    expect(response.status).toBe(400)
    expect(await app.balance(first)).toBe(90)
    expect(await app.balance(second)).toBe(20)
    const current = await app.request('GET', `/distribution/${record.id}`)
    expect((current.body as { ration_id: number }).ration_id).toBe(first)
  })
})

it('keeps fractional amounts and observations on a distribution edit', async () => {
  await withApp(async (app) => {
    const { first, person, date } = await pair(app)
    const record = await createDistribution(app, first, person, 10, date)
    const response = await app.request('PUT', '/distribution', {
      json: { ...record, amount: 5.25, observations: 'Updated note' },
    })
    expect(response.status).toBe(200)
    expect((response.body as { observations: string }).observations).toBe('Updated note')
    expect(await app.balance(first)).toBe(94.75)
  })
})

it('rejects invalid distribution amounts without changing stock', async () => {
  await withApp(async (app) => {
    const { first, person, date } = await pair(app)
    for (const amount of [-5, 0, 'NaN', 'Infinity']) {
      const response = await app.request('POST', '/distribution', {
        json: { ration_id: first, beneficiary_id: person, amount, date },
      })
      expect(response.status).toBe(422)
      expect(await app.balance(first)).toBe(100)
    }
  })
})

it('rejects a missing beneficiary before debiting stock', async () => {
  await withApp(async (app) => {
    const { first, date } = await pair(app)
    const response = await app.request('POST', '/distribution', {
      json: { ration_id: first, beneficiary_id: 999, amount: 5, date },
    })
    expect(response.status).toBe(404)
    expect(detail(response.body)).toBe('Beneficiário não encontrado')
    expect(await app.balance(first)).toBe(100)
  })
})

it('rejects a negative direct stock update', async () => {
  await withApp(async (app) => {
    const { first } = await pair(app)
    const record = (await app.request('GET', `/ration-stock/${first}`)).body
    const response = await app.request('PUT', `/ration-stock/${first}`, { json: { ...(record as object), stock: -1 } })
    expect(response.status).toBe(422)
    expect(await app.balance(first)).toBe(100)
  })
})

it('rejects insufficient stock without changing the balance', async () => {
  await withApp(async (app) => {
    const stockId = await app.stock(1)
    const response = await app.request('POST', '/distribution', {
      json: { ration_id: stockId, beneficiary_id: await app.beneficiary(), amount: 2, date: nowStamp() },
    })
    expect(response.status).toBe(400)
    expect(await app.balance(stockId)).toBe(1)
  })
})

it('rejects non positive inputs without changing the balance', async () => {
  await withApp(async (app) => {
    const stockId = await app.stock()
    for (const amount of [-5, 0, 'NaN', 'Infinity', '-Infinity']) {
      const response = await app.request('POST', '/ration-input', {
        json: { ration_stock_id: stockId, amount, date: nowStamp(), description: 'Invalid donation' },
      })
      expect(response.status).toBe(422)
      expect(await app.balance(stockId)).toBe(100)
    }
  })
})

it('keeps the stored input when an update amount is invalid', async () => {
  await withApp(async (app) => {
    const stockId = await app.stock()
    const payload = { ration_stock_id: stockId, amount: 5, date: nowStamp(), description: 'Donation' }
    const created = await app.request('POST', '/ration-input', { json: payload })
    expect(created.status).toBe(200)
    const inputId = (created.body as { id: number }).id
    for (const amount of [-5, 0, 'NaN', 'Infinity', '-Infinity']) {
      const response = await app.request('PUT', `/ration-input/${inputId}`, { json: { ...payload, id: inputId, amount } })
      expect(response.status).toBe(422)
      expect(await app.balance(stockId)).toBe(105)
      expect((await app.request('GET', `/ration-input/${inputId}`)).body).toMatchObject({ amount: 5 })
    }
  })
})

it('restores stock exactly once when a distribution is deleted', async () => {
  await withApp(async (app) => {
    const stockId = await app.stock()
    const created = await app.request('POST', '/distribution', {
      json: { ration_id: stockId, beneficiary_id: await app.beneficiary(), amount: 5, date: nowStamp() },
    })
    expect(created.status).toBe(200)
    const id = (created.body as { id: number }).id
    expect((await app.request('DELETE', `/distribution/${id}`)).status).toBe(200)
    expect(await app.balance(stockId)).toBe(100)
    const again = await app.request('DELETE', `/distribution/${id}`)
    expect(again.status).toBe(404)
    expect(await app.balance(stockId)).toBe(100)
  })
})

it('adjusts stock across create, update and delete of an input', async () => {
  await withApp(async (app) => {
    const stockId = await app.stock()
    const payload = { ration_stock_id: stockId, amount: 5.5, date: nowStamp(), description: 'Donation' }
    const created = await app.request('POST', '/ration-input', { json: payload })
    expect(created.status).toBe(200)
    const inputId = (created.body as { id: number }).id
    expect(await app.balance(stockId)).toBe(105.5)
    const updated = await app.request('PUT', `/ration-input/${inputId}`, { json: { ...payload, id: inputId, amount: 8.25 } })
    expect(updated.status).toBe(200)
    expect(await app.balance(stockId)).toBe(108.25)
    expect((await app.request('DELETE', `/ration-input/${inputId}`)).status).toBe(200)
    expect(await app.balance(stockId)).toBe(100)
  })
})

it('deducts a fractional distribution', async () => {
  await withApp(async (app) => {
    const stockId = await app.stock()
    const response = await app.request('POST', '/distribution', {
      json: { ration_id: stockId, beneficiary_id: await app.beneficiary(), amount: 2.75, date: nowStamp() },
    })
    expect(response.status).toBe(200)
    expect(await app.balance(stockId)).toBe(97.25)
  })
})

it('rejects an input whose route id does not match the body', async () => {
  await withApp(async (app) => {
    const response = await app.request('PUT', '/ration-input/1', {
      json: { id: 2, ration_stock_id: 1, amount: 1, date: nowStamp(), description: 'Donation' },
    })
    expect(response.status).toBe(400)
    expect(detail(response.body)).toBe('ID da rota não corresponde ao ID do corpo da requisição')
  })
})
