import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reportService } from '../services/reportService'
import { useAuth } from '../composables/useAuth'

const token = `a.${Buffer.from(JSON.stringify({ exp: Date.now() / 1000 + 300 })).toString('base64url')}.c`

describe('reportService', () => {
  beforeEach(() => {
    useAuth().clearToken()
    useAuth().setToken(token)
  })

  it('requests the monthly volume report with the applied filters', async () => {
    const payload = { summary: { total_volume: 6.5, total_distributions: 2, periods_count: 2, totals_by_unit: {} }, data: [] }
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify(payload)))

    const result = await reportService.getVolumeByMonth({
      startDate: '2026-01-01', endDate: '2026-12-31', rationId: 3,
    })

    expect(result).toEqual(payload)
    const [url, options] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('http://api.test/reports/distribution-volume-by-month?start_date=2026-01-01&end_date=2026-12-31&ration_id=3')
    expect(new Headers(options?.headers).get('Authorization')).toBe(`Bearer ${token}`)
  })

  it('omits ration_id when all categories are selected', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ summary: {}, data: [] })))
    await reportService.getVolumeByMonth({ startDate: '2026-01-01', endDate: '2026-01-31', rationId: null })
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe(
      'http://api.test/reports/distribution-volume-by-month?start_date=2026-01-01&end_date=2026-01-31',
    )
  })

  it('surfaces the backend validation message', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ detail: 'A data inicial não pode ser posterior à data final' }), { status: 400 }))
    await expect(reportService.getVolumeByMonth({ startDate: '2026-02-01', endDate: '2026-01-01' }))
      .rejects.toThrow('A data inicial não pode ser posterior à data final')
  })

  it('downloads the export using the authenticated client and the server file name', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('col1;col2', {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': 'attachment; filename="relatorio_volume_racao_2026.csv"',
      },
    }))

    const { blob, filename } = await reportService.exportVolumeByMonth('csv', {
      startDate: '2026-01-01', endDate: '2026-12-31', rationId: 2,
    })

    expect(filename).toBe('relatorio_volume_racao_2026.csv')
    expect(await blob.text()).toBe('col1;col2')
    const [url, options] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('http://api.test/reports/distribution-volume-by-month/export?format=csv&start_date=2026-01-01&end_date=2026-12-31&ration_id=2')
    expect(options?.headers).toBeDefined()
  })

  it('falls back to a default file name when the header is missing', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('%PDF-1.4', { status: 200 }))
    const { filename } = await reportService.exportVolumeByMonth('pdf', { startDate: '2026-01-01', endDate: '2026-01-31' })
    expect(filename).toBe('relatorio_volume_racao.pdf')
  })

  it('throws when the export fails', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ detail: 'Formato inválido. Use csv, xlsx ou pdf' }), { status: 400 }))
    await expect(reportService.exportVolumeByMonth('csv', { startDate: '2026-01-01', endDate: '2026-01-31' }))
      .rejects.toThrow('Formato inválido')
  })
})
