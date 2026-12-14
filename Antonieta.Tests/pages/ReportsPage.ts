import { Page, expect } from '@playwright/test'
import { BasePage } from './BasePage'

export class ReportsPage extends BasePage {
  selectors = {
    pageTitle: 'h1',
    reportTable: '.report-table',
    chartCard: '.chart-card',
    chartCanvas: '.chart-card canvas',
    totalsGrid: '.totals-grid',
    filterInputs: 'input[type="date"]',
    categorySelect: '.n-base-selection',
    categoryOptions: '.n-base-select-option',
    alert: '.n-alert',
    emptyState: '.n-empty',
    buttonSubmit: 'button:has-text("Gerar relatório")',
    buttonReset: 'button:has-text("Limpar filtros")',
    buttonExportCsv: 'button:has-text("Exportar CSV")',
    buttonExportXlsx: 'button:has-text("Exportar Excel")',
    buttonExportPdf: 'button:has-text("Exportar PDF")',
    menuItemReports: '.n-menu-item-content-header:has-text("Relatórios")'
  }

  async navigateToReports() {
    await this.navigate('/reports')
    await this.page.waitForLoadState('domcontentloaded')
    await this.page.waitForSelector(this.selectors.pageTitle, { timeout: 15000 })
    await this.page.waitForSelector(this.selectors.totalsGrid, { timeout: 15000 })
  }

  async verifyPageLoaded() {
    await expect(this.page.locator(this.selectors.pageTitle)).toContainText('Relatórios')
    await expect(this.page.locator(this.selectors.menuItemReports)).toBeVisible()
    await expect(this.page.locator(this.selectors.reportTable)).toBeVisible()
    await expect(this.page.locator(this.selectors.totalsGrid)).toBeVisible()
  }

  async verifyChartsRendered() {
    const canvases = this.page.locator(this.selectors.chartCanvas)
    await expect(canvases).toHaveCount(2)
    for (let index = 0; index < 2; index += 1) {
      const canvas = canvases.nth(index)
      await expect(canvas).toBeVisible()
      const hasPixels = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL().length > 2000)
      expect(hasPixels).toBe(true)
    }
  }

  async verifyTableHeaders(expected: string[]) {
    const headers = await this.page.locator(`${this.selectors.reportTable} thead th`).allTextContents()
    expect(headers.map(header => header.trim())).toEqual(expected)
  }

  async setPeriod(startDate: string, endDate: string) {
    const inputs = this.page.locator(this.selectors.filterInputs)
    await inputs.nth(0).fill(startDate)
    await inputs.nth(1).fill(endDate)
  }

  async selectCategory(name: string) {
    await this.page.locator(this.selectors.categorySelect).click()
    await this.page.locator(this.selectors.categoryOptions, { hasText: name }).first().click()
  }

  async submit() {
    await this.page.locator(this.selectors.buttonSubmit).click()
  }

  async reset() {
    await this.page.locator(this.selectors.buttonReset).click()
  }

  async verifyValidationError(message: string) {
    await expect(this.page.locator(this.selectors.alert)).toContainText(message)
  }

  async verifyEmptyState() {
    await expect(this.page.locator(this.selectors.emptyState)).toBeVisible()
    await expect(this.page.locator(this.selectors.reportTable)).toHaveCount(0)
  }

  async downloadExport(format: 'csv' | 'xlsx' | 'pdf') {
    const button = format === 'csv'
      ? this.page.locator(this.selectors.buttonExportCsv)
      : format === 'xlsx'
        ? this.page.locator(this.selectors.buttonExportXlsx)
        : this.page.locator(this.selectors.buttonExportPdf)
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      button.click(),
    ])
    return download
  }

  async bodyText(): Promise<string> {
    return (await this.page.locator('body').innerText()).replace(/\s+/g, ' ')
  }
}
