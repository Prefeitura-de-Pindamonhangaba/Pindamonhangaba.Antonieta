import { expect, it } from 'bun:test'
import ExcelJS from 'exceljs'
import { distribution, rationStock } from '@/shared/lib/db/schema'
import { detail, withApp, type App } from './support'

async function seed(app: App) {
  const stockId = await app.stock()
  const personId = await app.beneficiary()
  await app.db.insert(distribution).values([
    { rationId: stockId, beneficiaryId: personId, amount: 2.5, date: '2026-01-15 00:00:00', old: false },
    { rationId: stockId, beneficiaryId: personId, amount: 4, date: '2026-02-28 23:59:00', old: false },
    { rationId: stockId, beneficiaryId: personId, amount: 100, date: '2026-01-15 00:00:00', old: true },
  ])
  return { stockId, personId }
}

it('aggregates a year and excludes old records', async () => {
  await withApp(async (app) => {
    await seed(app)
    const response = await app.request('GET', '/reports/distribution-volume-by-month?year=2026')
    expect(response.status).toBe(200)
    const body = response.body as { summary: { total_volume: number; total_distributions: number; periods_count: number } }
    expect(body.summary.total_volume).toBe(6.5)
    expect(body.summary.total_distributions).toBe(2)
    expect(body.summary.periods_count).toBe(2)
  })
})

it('filters a report by month', async () => {
  await withApp(async (app) => {
    await seed(app)
    const response = await app.request('GET', '/reports/distribution-volume-by-month?year=2026&month=1')
    const body = response.body as { summary: { total_volume: number }; data: Array<{ month_year: string }> }
    expect(body.summary.total_volume).toBe(2.5)
    expect(body.data[0]?.month_year).toBe('2026-01')
  })
})

it('includes the whole final day of a date range', async () => {
  await withApp(async (app) => {
    await seed(app)
    const response = await app.request('GET', '/reports/distribution-volume-by-month?start_date=2026-02-01&end_date=2026-02-28')
    expect((response.body as { summary: { total_volume: number } }).summary.total_volume).toBe(4)
  })
})

it('returns an empty report for an unknown ration', async () => {
  await withApp(async (app) => {
    await seed(app)
    const response = await app.request('GET', '/reports/distribution-volume-by-month?year=2026&ration_id=999')
    const body = response.body as { data: unknown[]; summary: { total_volume: number } }
    expect(body.data).toEqual([])
    expect(body.summary.total_volume).toBe(0)
  })
})

it('rejects invalid report filters', async () => {
  await withApp(async (app) => {
    const invalid = await app.request('GET', '/reports/distribution-volume-by-month?start_date=invalid')
    expect(invalid.status).toBe(400)
    expect(detail(invalid.body)).toContain('Formato de data inválido')

    const inverted = await app.request('GET', '/reports/distribution-volume-by-month?start_date=2026-02-01&end_date=2026-01-01')
    expect(inverted.status).toBe(400)
    expect(detail(inverted.body)).toContain('posterior')

    const longRange = await app.request('GET', '/reports/distribution-volume-by-month?start_date=2010-01-01&end_date=2026-01-01')
    expect(longRange.status).toBe(400)
    expect(detail(longRange.body)).toContain('10 anos')

    for (const endpoint of ['distribution-volume-by-month', 'distribution-summary-by-ration']) {
      const mixed = await app.request('GET', `/reports/${endpoint}?year=2026&start_date=2026-01-01`)
      expect(mixed.status).toBe(400)
      expect(detail(mixed.body)).toContain('não ambos')
      expect((await app.request('GET', `/reports/${endpoint}?month=13`)).status).toBe(400)
    }
  })
})

it('uses the current year when only the month is informed', async () => {
  await withApp(async (app) => {
    const { stockId, personId } = await seed(app)
    const year = new Date().getFullYear()
    await app.db.insert(distribution).values({
      rationId: stockId,
      beneficiaryId: personId,
      amount: 7,
      date: `${year}-03-10 10:00:00`,
      old: false,
    })
    const volume = await app.request('GET', '/reports/distribution-volume-by-month?month=3')
    const summary = await app.request('GET', '/reports/distribution-summary-by-ration?month=3')
    expect((volume.body as { summary: { total_volume: number } }).summary.total_volume).toBe(7)
    expect((summary.body as { summary: { total_volume: number }; data: Array<{ unique_beneficiaries: number }> }).summary.total_volume).toBe(7)
    expect((summary.body as { data: Array<{ unique_beneficiaries: number }> }).data[0]?.unique_beneficiaries).toBe(1)
  })
})

it('keeps unit totals separate and still sums the overall volume', async () => {
  await withApp(async (app) => {
    const { personId } = await seed(app)
    const [unitStock] = await app.db.insert(rationStock).values({
      name: 'Ração fracionada',
      description: 'Test',
      unit: 'un',
      stock: 10,
    }).returning()
    await app.db.insert(distribution).values({
      rationId: unitStock?.id ?? 0,
      beneficiaryId: personId,
      amount: 3,
      date: '2026-01-20 00:00:00',
      old: false,
    })
    const response = await app.request('GET', '/reports/distribution-volume-by-month?year=2026')
    const summary = (response.body as {
      summary: { totals_by_unit: Record<string, { volume: number; distributions: number }>; total_volume: number }
    }).summary
    expect(summary.totals_by_unit.kg).toEqual({ volume: 6.5, distributions: 2 })
    expect(summary.totals_by_unit.un).toEqual({ volume: 3, distributions: 1 })
    expect(summary.total_volume).toBe(9.5)
  })
})

it('exports csv, xlsx and pdf with the report rules', async () => {
  await withApp(async (app) => {
    const { stockId } = await seed(app)
    const csv = await app.request('GET', '/reports/distribution-volume-by-month/export?format=csv&year=2026')
    expect(csv.status).toBe(200)
    expect(csv.headers.get('content-type')).toBe('text/csv; charset=utf-8')
    expect(csv.headers.get('content-disposition')).toBe('attachment; filename="relatorio_volume_racao_2026.csv"')
    expect(csv.buffer[0]).toBe(0xef)
    expect(csv.buffer[1]).toBe(0xbb)
    expect(csv.buffer[2]).toBe(0xbf)
    const text = new TextDecoder().decode(csv.buffer).replace(/^\uFEFF/, '')
    expect(text.split('\r\n')[0]).toBe('Mês;Tipo de Ração;Unidade;Volume;Distribuições')
    expect(text).toContain('01/2026;Test ration;kg;2,50;1')
    expect(text).toContain('02/2026;Test ration;kg;4,00;1')
    expect(text).toContain(';TOTAL;kg;6,50;2')
    expect(text).not.toContain('102,50')
    expect(text).toContain('Emitido em;')
    expect(text).toContain('Usuário;User')

    const ranged = await app.request('GET', '/reports/distribution-volume-by-month/export?format=csv&start_date=2026-01-01&end_date=2026-01-31')
    expect(ranged.headers.get('content-disposition')).toBe('attachment; filename="relatorio_volume_racao_2026-01-01_a_2026-01-31.csv"')
    const rangedText = new TextDecoder().decode(ranged.buffer)
    expect(rangedText).toContain('01/2026;Test ration;kg;2,50;1')
    expect(rangedText).not.toContain('02/2026')

    const unknown = await app.request('GET', '/reports/distribution-volume-by-month/export?format=csv&year=2026&ration_id=999')
    expect(unknown.status).toBe(200)
    expect(new TextDecoder().decode(unknown.buffer)).not.toContain('Test ration')

    const xlsx = await app.request('GET', `/reports/distribution-volume-by-month/export?format=xlsx&year=2026&ration_id=${stockId}`)
    expect(xlsx.headers.get('content-type')).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    expect(xlsx.headers.get('content-disposition')).toBe('attachment; filename="relatorio_volume_racao_2026.xlsx"')
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(xlsx.buffer as never)
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(['Resumo mensal', 'Filtros'])
    const values: unknown[] = []
    workbook.getWorksheet('Resumo mensal')?.eachRow((row) => {
      row.eachCell((cell) => { if (cell.value != null) values.push(cell.value) })
    })
    expect(values).toContain(2.5)
    expect(values).toContain(4)
    expect(values).toContain('Test ration')
    expect(values).toContain(6.5)
    const filters = new Map<string, unknown>()
    workbook.getWorksheet('Filtros')?.eachRow((row, index) => {
      if (index < 2) return
      filters.set(String(row.getCell(1).value), row.getCell(2).value)
    })
    expect(filters.get('Categoria')).toBe('Test ration')
    expect(filters.get('Registros antigos')).toBe('Excluídos do relatório')
    expect(filters.get('Emitido por')).toBe('User')
    expect(filters.get('Total de distribuições')).toBe(2)
    expect(filters.get('Volume total (kg)')).toBe(6.5)

    const pdf = await app.request('GET', '/reports/distribution-volume-by-month/export?format=pdf&year=2026')
    expect(pdf.headers.get('content-type')).toBe('application/pdf')
    expect(pdf.headers.get('content-disposition')).toBe('attachment; filename="relatorio_volume_racao_2026.pdf"')
    expect(pdf.text.startsWith('%PDF')).toBe(true)
    expect(pdf.buffer.length).toBeGreaterThan(1500)

    const emptyPdf = await app.request('GET', '/reports/distribution-volume-by-month/export?format=pdf&year=2026&ration_id=999')
    expect(emptyPdf.text.startsWith('%PDF')).toBe(true)
    expect(emptyPdf.buffer.length).toBeGreaterThan(800)

    const badFormat = await app.request('GET', '/reports/distribution-volume-by-month/export?format=docx&year=2026')
    expect(badFormat.status).toBe(400)
    expect(detail(badFormat.body)).toContain('Formato inválido')
    expect((await app.request('GET', '/reports/distribution-volume-by-month/export?format=csv&year=2026', { auth: 'none' })).status).toBe(401)
    const badRange = await app.request('GET', '/reports/distribution-volume-by-month/export?format=csv&start_date=2026-02-01&end_date=2026-01-01')
    expect(badRange.status).toBe(400)
    expect(detail(badRange.body)).toContain('posterior')
  })
})
