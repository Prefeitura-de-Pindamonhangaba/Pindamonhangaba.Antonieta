import { useRuntimeConfig } from '#app'
import { apiFetch } from '~/utils/apiFetch'
import { buildReportQuery } from '~/utils/reportFilters'
import type { DistributionVolumeReport, ReportExportFormat } from '~/models/reportModel'

interface ReportQueryParams {
  startDate?: string
  endDate?: string
  rationId?: number | null
}

function baseUrl(): string {
  return `${useRuntimeConfig().public.backendUrl}/reports/distribution-volume-by-month`
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const payload = await response.json()
    return payload?.detail || fallback
  } catch {
    return fallback
  }
}

function filenameFromDisposition(disposition: string | null, format: ReportExportFormat): string {
  const match = disposition?.match(/filename="?([^";]+)"?/i)
  return match?.[1] || `relatorio_volume_racao.${format}`
}

export const reportService = {
  async getVolumeByMonth(params: ReportQueryParams): Promise<DistributionVolumeReport> {
    const query = buildReportQuery(params)
    const response = await apiFetch(`${baseUrl()}${query ? `?${query}` : ''}`)
    if (!response.ok) {
      throw new Error(await readErrorMessage(response, 'Não foi possível gerar o relatório'))
    }
    return response.json()
  },

  async exportVolumeByMonth(
    format: ReportExportFormat,
    params: ReportQueryParams,
  ): Promise<{ blob: Blob; filename: string }> {
    const query = buildReportQuery(params)
    const response = await apiFetch(
      `${baseUrl()}/export?format=${encodeURIComponent(format)}${query ? `&${query}` : ''}`,
    )
    if (!response.ok) {
      throw new Error(await readErrorMessage(response, 'Não foi possível exportar o relatório'))
    }
    return {
      blob: await response.blob(),
      filename: filenameFromDisposition(response.headers.get('content-disposition'), format),
    }
  },
}
