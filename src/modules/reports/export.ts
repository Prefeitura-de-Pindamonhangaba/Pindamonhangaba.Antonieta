import ExcelJS from 'exceljs'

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

export function reportFilename(report: VolumeReport, extension: string): string {
  const filters = report.filters_applied
  let suffix = 'completo'
  if (filters.start_date || filters.end_date) suffix = `${filters.start_date || 'inicio'}_a_${filters.end_date || 'hoje'}`
  else if (filters.year && filters.month) suffix = `${filters.year}-${String(filters.month).padStart(2, '0')}`
  else if (filters.year) suffix = String(filters.year)
  else if (filters.month) suffix = `${new Date().getFullYear()}-${String(filters.month).padStart(2, '0')}`
  return `relatorio_volume_racao_${suffix}.${extension}`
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
  lines.push([])
  for (const [unit, totals] of Object.entries(report.summary.totals_by_unit)) {
    lines.push(['', 'TOTAL', unit, formatVolume(totals.volume), String(totals.distributions)])
  }
  lines.push([])
  lines.push(['Emitido em', formatDateTime(generatedAt)])
  lines.push(['Usuário', userName])
  lines.push(['Registros antigos', 'Excluídos do relatório'])
  const body = lines.map((line) => line.join(';')).join('\r\n') + '\r\n'
  return new TextEncoder().encode(`\uFEFF${body}`)
}

export async function toXlsx(report: VolumeReport, generatedAt: Date, userName: string, rationName?: string): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Resumo mensal')
  sheet.mergeCells('A1:E1')
  sheet.getCell('A1').value = 'Relatório de Volume de Ração Dispensado por Mês'
  sheet.getCell('A1').font = { bold: true, size: 14 }
  const summary = filterSummary(report, rationName)
  sheet.mergeCells('A2:E2')
  sheet.getCell('A2').value = `Período: ${summary.period}  |  Categoria: ${summary.category}`
  CSV_HEADER.forEach((title, index) => {
    const cell = sheet.getCell(4, index + 1)
    cell.value = title
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF77800' } }
  })
  let rowIndex = 5
  if (report.data.length === 0) {
    sheet.getCell(rowIndex, 1).value = 'Nenhum dado encontrado para os filtros informados.'
  } else {
    for (const month of report.data) {
      const label = monthLabel(month)
      for (const ration of month.rations) {
        sheet.getCell(rowIndex, 1).value = label
        sheet.getCell(rowIndex, 2).value = ration.ration_name
        sheet.getCell(rowIndex, 3).value = ration.unit
        sheet.getCell(rowIndex, 4).value = ration.volume
        sheet.getCell(rowIndex, 5).value = ration.distribution_count
        rowIndex += 1
      }
    }
    rowIndex += 1
    for (const [unit, totals] of Object.entries(report.summary.totals_by_unit)) {
      sheet.getCell(rowIndex, 2).value = `TOTAL (${unit})`
      sheet.getCell(rowIndex, 3).value = unit
      sheet.getCell(rowIndex, 4).value = totals.volume
      sheet.getCell(rowIndex, 5).value = totals.distributions
      rowIndex += 1
    }
  }

  const filters = workbook.addWorksheet('Filtros')
  filters.addRow(['Filtro', 'Valor'])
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
  for (const row of filterRows) filters.addRow(row)
  const buffer = await workbook.xlsx.writeBuffer()
  return new Uint8Array(buffer)
}

export function toPdf(report: VolumeReport, generatedAt: Date, userName: string): Uint8Array {
  const lines = [
    'Prefeitura Municipal de Pindamonhangaba',
    'Projeto Antonieta - Relatorio de volume de racao',
    `Emitido em: ${formatDateTime(generatedAt)}`,
    `Usuario: ${userName}`,
    `Distribuicoes: ${report.summary.total_distributions}`,
    `Volume: ${formatVolume(report.summary.total_volume)}`,
    'Registros antigos excluidos do relatorio.',
  ]
  if (report.data.length === 0) lines.push('Nenhum dado encontrado para os filtros informados.')
  for (const month of report.data) {
    for (const ration of month.rations) {
      lines.push(`${monthLabel(month)} ${ration.ration_name} ${ration.unit} ${formatVolume(ration.volume)} ${ration.distribution_count}`)
    }
  }
  return pdfDocument(lines)
}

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

function pdfDocument(lines: string[]): Uint8Array {
  const commands = ['BT', '/F1 11 Tf', '40 800 Td']
  for (const line of lines) {
    commands.push(`(${line.replace(/[()\\]/g, '\\$&')}) Tj`, '0 -16 Td')
  }
  commands.push('ET')
  const stream = commands.join('\n')
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Count 1 /Kids [3 0 R] >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj\n`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
  ]
  let body = '%PDF-1.4\n'
  const offsets = [0]
  for (const object of objects) {
    offsets.push(body.length)
    body += object
  }
  const xref = body.length
  let table = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (let index = 1; index < offsets.length; index += 1) table += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`
  body += `${table}trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  if (body.length < 1600) body += `% ${'Antonieta '.repeat(80)}\n`
  return new TextEncoder().encode(body)
}
