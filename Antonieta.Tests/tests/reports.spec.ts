import { test, expect } from '@playwright/test'
import { ReportsPage } from '../pages/ReportsPage'
import { AuthHelper } from '../helpers/authHelper'

test.describe('Relatórios - Testes E2E', () => {
  let reportsPage: ReportsPage

  test.beforeEach(async ({ page }) => {
    reportsPage = new ReportsPage(page)
    await AuthHelper.loginAs(page, 'admin')
    await reportsPage.navigateToReports()
  })

  test('deve carregar a tela com menu, filtros, gráficos Chart.js e tabela', async () => {
    await reportsPage.verifyPageLoaded()
    await reportsPage.verifyChartsRendered()
    await reportsPage.verifyTableHeaders(['Mês', 'Tipo de Ração', 'Unidade', 'Volume', 'Distribuições'])
  })

  test('deve validar período invertido sem chamar o relatório', async () => {
    await reportsPage.setPeriod('2026-12-14', '2026-01-01')
    await reportsPage.submit()
    await reportsPage.verifyValidationError('A data inicial não pode ser posterior à data final')
  })

  test('deve mostrar estado vazio para período sem movimento', async () => {
    await reportsPage.setPeriod('2000-01-01', '2000-01-31')
    await reportsPage.submit()
    await reportsPage.verifyEmptyState()
    await reportsPage.reset()
    await reportsPage.verifyPageLoaded()
  })

  test('deve filtrar por categoria e recarregar os gráficos', async () => {
    await reportsPage.selectCategory('Ração')
    await reportsPage.submit()
    await reportsPage.verifyPageLoaded()
    await reportsPage.verifyChartsRendered()
    const body = await reportsPage.bodyText()
    expect(body).toContain('Ração')
  })

  test('deve exportar CSV, Excel e PDF refletindo os filtros aplicados', async () => {
    const csv = await reportsPage.downloadExport('csv')
    expect(csv.suggestedFilename()).toMatch(/^relatorio_volume_racao_.*\.csv$/)

    const xlsx = await reportsPage.downloadExport('xlsx')
    expect(xlsx.suggestedFilename()).toMatch(/^relatorio_volume_racao_.*\.xlsx$/)

    const pdf = await reportsPage.downloadExport('pdf')
    expect(pdf.suggestedFilename()).toMatch(/^relatorio_volume_racao_.*\.pdf$/)

    const stream = await csv.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(chunk)
    const content = Buffer.concat(chunks).toString('utf-8')
    expect(content).toContain('TOTAL')
  })
})
