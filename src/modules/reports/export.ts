import ExcelJS from 'exceljs'
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'

type VolumeReport = {
  filters_applied: {
    year: number | null
    month: number | null
    ration_id: number | null
    start_date: string | null
    end_date: string | null
    beneficiary_id: number | null
  }
  summary: {
    total_volume: number
    total_distributions: number
    periods_count: number
    totals_by_unit: Record<string, { volume: number; distributions: number }>
  }
  data: Array<{
    year: number
    month: number
    rations: Array<{ ration_name: string; unit: string; volume: number; distribution_count: number }>
    totals_by_unit_month: Record<string, { volume: number; distributions: number }>
  }>
}

const CSV_HEADER = ['Mês', 'Tipo de Ração', 'Unidade', 'Volume', 'Distribuições']
const ORANGE_ARGB = 'FFF77800'
const GRID_ARGB = 'FFD9D9D9'
const SUBTOTAL_ARGB = 'FFF5F5F5'
const TOTAL_ARGB = 'FFFFF1DC'
const WHITE_ARGB = 'FFFFFFFF'
const INSTITUTION = 'Prefeitura Municipal de Pindamonhangaba — Secretaria de Tecnologia, Inovação e Projetos'
const REPORT_TITLE = 'Projeto Antonieta — Relatório de Volume de Ração Dispensado por Mês'

export function reportFilename(report: VolumeReport, extension: string): string {
  const filters = report.filters_applied
  let suffix = 'completo'
  if (filters.start_date || filters.end_date) suffix = `${filters.start_date || 'inicio'}_a_${filters.end_date || 'hoje'}`
  else if (filters.year && filters.month) suffix = `${filters.year}-${String(filters.month).padStart(2, '0')}`
  else if (filters.year) suffix = String(filters.year)
  else if (filters.month) suffix = `${new Date().getFullYear()}-${String(filters.month).padStart(2, '0')}`
  return `relatorio_volume_racao_${suffix}.${extension}`
}

/* --------------------------------------------------------------------- CSV */

function csvField(value: string): string {
  return /[;"\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function toCsv(report: VolumeReport, generatedAt: Date, userName: string): Uint8Array {
  const lines: string[][] = [CSV_HEADER]
  for (const month of report.data) {
    const label = monthLabel(month)
    for (const ration of month.rations) {
      lines.push([label, ration.ration_name, ration.unit, formatVolume(ration.volume), String(ration.distribution_count)])
    }
    for (const [unit, totals] of Object.entries(month.totals_by_unit_month)) {
      lines.push([label, 'Subtotal do mês', unit, formatVolume(totals.volume), String(totals.distributions)])
    }
  }
  if (Object.keys(report.summary.totals_by_unit).length > 0) {
    lines.push([])
    for (const [unit, totals] of Object.entries(report.summary.totals_by_unit)) {
      lines.push(['', 'TOTAL', unit, formatVolume(totals.volume), String(totals.distributions)])
    }
  }
  lines.push([])
  lines.push(['Emitido em', formatDateTime(generatedAt)])
  lines.push(['Usuário', userName])
  lines.push(['Registros antigos', 'Excluídos do relatório'])
  const body = lines.map((line) => line.map(csvField).join(';')).join('\r\n') + '\r\n'
  return new TextEncoder().encode(`\uFEFF${body}`)
}

/* -------------------------------------------------------------------- XLSX */

export async function toXlsx(report: VolumeReport, generatedAt: Date, userName: string, rationName?: string): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Resumo mensal')
  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: GRID_ARGB } },
    left: { style: 'thin', color: { argb: GRID_ARGB } },
    bottom: { style: 'thin', color: { argb: GRID_ARGB } },
    right: { style: 'thin', color: { argb: GRID_ARGB } },
  }
  const headerFill: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ORANGE_ARGB } }
  const borderRow = (rowIndex: number) => {
    for (let column = 1; column <= 5; column += 1) sheet.getCell(rowIndex, column).border = thinBorder
  }

  sheet.mergeCells('A1:E1')
  sheet.getCell('A1').value = 'Relatório de Volume de Ração Dispensado por Mês'
  sheet.getCell('A1').font = { bold: true, size: 14 }
  const summary = filterSummary(report, rationName)
  sheet.mergeCells('A2:E2')
  sheet.getCell('A2').value = `Período: ${summary.period}  |  Categoria: ${summary.category}`

  CSV_HEADER.forEach((title, index) => {
    const cell = sheet.getCell(4, index + 1)
    cell.value = title
    cell.font = { bold: true, color: { argb: WHITE_ARGB } }
    cell.fill = headerFill
    cell.alignment = { horizontal: 'center', vertical: 'middle' }
    cell.border = thinBorder
  })

  let rowIndex = 5
  if (report.data.length === 0) {
    sheet.mergeCells(rowIndex, 1, rowIndex, 5)
    sheet.getCell(rowIndex, 1).value = 'Nenhum dado encontrado para os filtros informados.'
    rowIndex += 1
  } else {
    for (const month of report.data) {
      const label = monthLabel(month)
      let monthStyleApplied = false
      for (const ration of month.rations) {
        sheet.getCell(rowIndex, 1).value = label
        sheet.getCell(rowIndex, 2).value = ration.ration_name
        sheet.getCell(rowIndex, 3).value = ration.unit
        const volumeCell = sheet.getCell(rowIndex, 4)
        volumeCell.value = ration.volume
        volumeCell.numFmt = '#,##0.00'
        sheet.getCell(rowIndex, 5).value = ration.distribution_count
        borderRow(rowIndex)
        monthStyleApplied = true
        rowIndex += 1
      }
      for (const [unit, totals] of Object.entries(month.totals_by_unit_month)) {
        if (!monthStyleApplied) sheet.getCell(rowIndex, 1).value = label
        sheet.getCell(rowIndex, 2).value = 'Subtotal do mês'
        sheet.getCell(rowIndex, 3).value = unit
        const volumeCell = sheet.getCell(rowIndex, 4)
        volumeCell.value = totals.volume
        volumeCell.numFmt = '#,##0.00'
        sheet.getCell(rowIndex, 5).value = totals.distributions
        for (let column = 1; column <= 5; column += 1) sheet.getCell(rowIndex, column).font = { bold: true }
        borderRow(rowIndex)
        monthStyleApplied = true
        rowIndex += 1
      }
    }
    rowIndex += 1
    for (const [unit, totals] of Object.entries(report.summary.totals_by_unit)) {
      sheet.getCell(rowIndex, 2).value = `TOTAL (${unit})`
      sheet.getCell(rowIndex, 3).value = unit
      const volumeCell = sheet.getCell(rowIndex, 4)
      volumeCell.value = totals.volume
      volumeCell.numFmt = '#,##0.00'
      sheet.getCell(rowIndex, 5).value = totals.distributions
      for (let column = 1; column <= 5; column += 1) sheet.getCell(rowIndex, column).font = { bold: true }
      borderRow(rowIndex)
      rowIndex += 1
    }
  }

  const widths = [14, 38, 10, 14, 16]
  widths.forEach((width, index) => { sheet.getColumn(index + 1).width = width })
  sheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 4 }]

  const filtersSheet = workbook.addWorksheet('Filtros')
  const headerRow = filtersSheet.addRow(['Filtro', 'Valor'])
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: WHITE_ARGB } }
    cell.fill = headerFill
  })
  const filterRows: Array<[string, string | number]> = [
    ['Período', summary.period],
    ['Categoria', summary.category],
    ['Beneficiário', summary.beneficiary],
    ['Registros antigos', 'Excluídos do relatório'],
    ['Meses no período', report.summary.periods_count],
    ['Total de distribuições', report.summary.total_distributions],
  ]
  for (const [unit, totals] of Object.entries(report.summary.totals_by_unit)) {
    filterRows.push([`Volume total (${unit})`, totals.volume])
  }
  filterRows.push(['Emitido em', formatDateTime(generatedAt)], ['Emitido por', userName])
  for (const row of filterRows) {
    const added = filtersSheet.addRow(row)
    if (typeof added.getCell(2).value === 'number' && String(row[0]).startsWith('Volume total')) {
      added.getCell(2).numFmt = '#,##0.00'
    }
  }
  filtersSheet.getColumn(1).width = 24
  filtersSheet.getColumn(2).width = 44

  const buffer = await workbook.xlsx.writeBuffer()
  return new Uint8Array(buffer)
}

/* --------------------------------------------------------------------- PDF */

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MM = 72 / 25.4
const MARGIN_X = 15 * MM
const MARGIN_TOP = 15 * MM
const MARGIN_BOTTOM = 20 * MM
const COLUMN_WIDTHS = [22, 78, 18, 26, 36].map((value) => value * MM)
const FONT_SIZE = 8.5
const CELL_LEADING = 10.5
const CELL_PAD_X = 4
const CELL_PAD_Y = 3

const ORANGE = rgb(247 / 255, 120 / 255, 0)
const GRID = rgb(217 / 255, 217 / 255, 217 / 255)
const SUBTOTAL_BG = rgb(245 / 255, 245 / 255, 245 / 255)
const TOTAL_BG = rgb(1, 241 / 255, 220 / 255)
const TITLE_COLOR = rgb(38 / 255, 50 / 255, 56 / 255)
const META_COLOR = rgb(51 / 255, 51 / 255, 51 / 255)
const MUTED_COLOR = rgb(102 / 255, 102 / 255, 102 / 255)
const INSTITUTION_COLOR = rgb(85 / 255, 85 / 255, 85 / 255)
const WHITE = rgb(1, 1, 1)

type TableCell = { text: string; lines: string[]; right?: boolean; bold?: boolean; wrap?: boolean }
type TableRowKind = 'header' | 'data' | 'subtotal' | 'total'

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (!current || font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines.length > 0 ? lines : ['']
}

export async function toPdf(report: VolumeReport, generatedAt: Date, userName: string, rationName?: string): Promise<Uint8Array> {
  const document = await PDFDocument.create()
  document.setTitle('Relatório de Volume de Ração Dispensado por Mês')
  document.setAuthor('Projeto Antonieta')

  const regular = await document.embedFont(StandardFonts.Helvetica)
  const bold = await document.embedFont(StandardFonts.HelveticaBold)

  const pages: PDFPage[] = []
  const newPage = (): PDFPage => {
    const created = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    pages.push(created)
    return created
  }
  let page = newPage()
  let cursor = PAGE_HEIGHT - MARGIN_TOP
  const bottomLimit = MARGIN_BOTTOM + 6

  function ensureSpace(height: number) {
    if (cursor - height < bottomLimit) {
      page = newPage()
      cursor = PAGE_HEIGHT - MARGIN_TOP
    }
  }

  function drawLineText(text: string, size: number, options: { bold?: boolean; color?: ReturnType<typeof rgb>; leading?: number; after?: number; before?: number }) {
    const font = options.bold ? bold : regular
    const leading = options.leading ?? size * 1.2
    ensureSpace((options.before ?? 0) + leading + (options.after ?? 0))
    cursor -= options.before ?? 0
    page.drawText(text, {
      x: MARGIN_X,
      y: cursor - size * 0.85,
      font,
      size,
      color: options.color ?? META_COLOR,
    })
    cursor -= leading + (options.after ?? 0)
  }

  const filterSummaryValue = filterSummary(report, rationName)

  drawLineText(INSTITUTION, 8, { color: INSTITUTION_COLOR, after: 2 })
  drawLineText(REPORT_TITLE, 14, { bold: true, color: TITLE_COLOR, leading: 18, before: 4, after: 6 })
  drawLineText(
    `Período: ${filterSummaryValue.period}   Categoria: ${filterSummaryValue.category}   Beneficiário: ${filterSummaryValue.beneficiary}`,
    9,
    { after: 2 },
  )
  drawLineText('Registros antigos (migrados) não são considerados neste relatório.', 9, { after: 2 })
  cursor -= 8

  const columnX: number[] = []
  let runningX = MARGIN_X
  for (const width of COLUMN_WIDTHS) {
    columnX.push(runningX)
    runningX += width
  }

  function buildCell(text: string, columnIndex: number, kind: TableRowKind): TableCell {
    const isHeader = kind === 'header'
    const isBold = isHeader || kind === 'subtotal' || kind === 'total'
    const right = columnIndex >= 3
    const font = isBold ? bold : regular
    const shouldWrap = columnIndex === 1 && kind !== 'header'
    const maxWidth = COLUMN_WIDTHS[columnIndex] - 2 * CELL_PAD_X
    const lines = shouldWrap ? wrapText(text, font, FONT_SIZE, maxWidth) : [text]
    return { text, lines, right, bold: isBold }
  }

  function rowHeight(row: TableCell[]): number {
    const maxLines = Math.max(...row.map(cell => cell.lines.length))
    return maxLines * CELL_LEADING + 2 * CELL_PAD_Y
  }

  function drawRow(row: TableCell[], kind: TableRowKind) {
    const height = rowHeight(row)
    if (kind !== 'header') {
      ensureSpace(height)
    } else if (cursor - height < bottomLimit) {
      page = newPage()
      cursor = PAGE_HEIGHT - MARGIN_TOP
    }
    const background = kind === 'header' ? ORANGE : kind === 'subtotal' ? SUBTOTAL_BG : kind === 'total' ? TOTAL_BG : undefined
    const yTop = cursor
    const yBottom = cursor - height
    row.forEach((cell, index) => {
      const x = columnX[index]
      const width = COLUMN_WIDTHS[index]
      if (background) {
        page.drawRectangle({ x, y: yBottom, width, height, color: background })
      }
      page.drawRectangle({
        x, y: yBottom, width, height,
        borderColor: GRID, borderWidth: 0.4,
      })
      if (kind === 'total') {
        page.drawLine({
          start: { x, y: yTop }, end: { x: x + width, y: yTop },
          thickness: 0.8, color: ORANGE,
        })
      }
      const font = cell.bold ? bold : regular
      const color = kind === 'header' ? WHITE : META_COLOR
      cell.lines.forEach((line, lineIndex) => {
        const baseline = yTop - CELL_PAD_Y - FONT_SIZE * 0.8 - lineIndex * CELL_LEADING
        const textWidth = font.widthOfTextAtSize(line, FONT_SIZE)
        const textX = cell.right ? x + width - CELL_PAD_X - textWidth : x + CELL_PAD_X
        if (line.length > 0) {
          page.drawText(line, { x: textX, y: baseline, font, size: FONT_SIZE, color })
        }
      })
    })
    cursor -= height
  }

  function drawTableHeader() {
    const headers = CSV_HEADER.map((title, index) => buildCell(title, index, 'header'))
    drawRow(headers, 'header')
  }

  if (report.data.length === 0) {
    drawLineText('Nenhum dado encontrado para os filtros informados.', FONT_SIZE, { leading: CELL_LEADING })
  } else {
    drawTableHeader()
    for (const month of report.data) {
      const label = monthLabel(month)
      for (const ration of month.rations) {
        drawRow([
          buildCell(label, 0, 'data'),
          buildCell(ration.ration_name, 1, 'data'),
          buildCell(ration.unit, 2, 'data'),
          buildCell(formatVolume(ration.volume), 3, 'data'),
          buildCell(String(ration.distribution_count), 4, 'data'),
        ], 'data')
      }
      for (const [unit, totals] of Object.entries(month.totals_by_unit_month)) {
        drawRow([
          buildCell('', 0, 'subtotal'),
          buildCell('Subtotal do mês', 1, 'subtotal'),
          buildCell(unit, 2, 'subtotal'),
          buildCell(formatVolume(totals.volume), 3, 'subtotal'),
          buildCell(String(totals.distributions), 4, 'subtotal'),
        ], 'subtotal')
      }
    }
    for (const [unit, totals] of Object.entries(report.summary.totals_by_unit)) {
      drawRow([
        buildCell('', 0, 'total'),
        buildCell(`TOTAL (${unit})`, 1, 'total'),
        buildCell(unit, 2, 'total'),
        buildCell(formatVolume(totals.volume), 3, 'total'),
        buildCell(String(totals.distributions), 4, 'total'),
      ], 'total')
    }
    cursor -= 8
    drawLineText(
      `Resumo: ${report.summary.periods_count} mês(es) com movimento, ${report.summary.total_distributions} distribuição(ões) no período.`,
      9,
      { after: 2 },
    )
  }

  cursor -= 10
  drawLineText(
    `Emitido em ${formatDateTime(generatedAt)} por ${userName}. Fonte: sistema Antonieta — módulo de relatórios.`,
    7.5,
    { color: MUTED_COLOR, leading: 9 },
  )

  pages.forEach((currentPage, index) => {
    currentPage.drawText('Projeto Antonieta — Relatório de Volume de Ração Dispensado por Mês', {
      x: MARGIN_X,
      y: 10 * MM,
      font: regular,
      size: 7.5,
      color: MUTED_COLOR,
    })
    const footerRight = `Página ${index + 1}`
    const width = regular.widthOfTextAtSize(footerRight, 7.5)
    currentPage.drawText(footerRight, {
      x: PAGE_WIDTH - MARGIN_X - width,
      y: 10 * MM,
      font: regular,
      size: 7.5,
      color: MUTED_COLOR,
    })
  })

  return document.save()
}

/* ------------------------------------------------------------------ helpers */

function filterSummary(report: VolumeReport, rationName?: string) {
  const filters = report.filters_applied
  return {
    period: periodLabel(filters),
    category: rationName ?? (filters.ration_id != null ? `ID ${filters.ration_id}` : 'Todas'),
    beneficiary: filters.beneficiary_id != null ? `ID ${filters.beneficiary_id}` : 'Todos',
  }
}

function periodLabel(filters: VolumeReport['filters_applied']): string {
  if (filters.start_date || filters.end_date) return `${formatIso(filters.start_date) || 'início'} a ${formatIso(filters.end_date) || 'hoje'}`
  if (filters.year && filters.month) return `${String(filters.month).padStart(2, '0')}/${filters.year}`
  if (filters.year) return String(filters.year)
  if (filters.month) return `${String(filters.month).padStart(2, '0')}/${new Date().getFullYear()}`
  return 'Período completo'
}

function formatIso(value: string | null): string {
  if (!value) return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value
}

function monthLabel(month: { month: number; year: number }): string {
  return `${String(month.month).padStart(2, '0')}/${month.year}`
}

function formatVolume(value: number): string {
  return value.toFixed(2).replace('.', ',')
}

function formatDateTime(value: Date): string {
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${pad(value.getDate())}/${pad(value.getMonth() + 1)}/${value.getFullYear()} ${pad(value.getHours())}:${pad(value.getMinutes())}`
}
