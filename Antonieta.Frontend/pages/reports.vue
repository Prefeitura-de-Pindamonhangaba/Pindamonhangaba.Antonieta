<template>
  <page-wrapper :loading="pageLoading">
    <n-space vertical size="large">
      <div class="page-header">
        <n-h1>Relatórios</n-h1>
        <n-divider class="divider" />
      </div>

      <n-text depth="3">
        Volume de ração dispensado por mês. Registros antigos (migrados) não são considerados.
      </n-text>

      <ReportFilters
        v-model="filters"
        :ration-types="rationTypes"
        :loading="loading"
        @submit="handleSubmit"
      />

      <template v-if="report && monthRows.length">
        <div class="totals-grid">
          <n-card v-for="total in unitTotals" :key="total.unit" class="total-card">
            <n-statistic :label="`Volume total (${total.unit})`">
              {{ formatVolume(total.volume) }} {{ total.unit }}
            </n-statistic>
            <n-text depth="3">{{ total.distributions }} distribuição(ões)</n-text>
          </n-card>
          <n-card class="total-card">
            <n-statistic label="Meses com movimento">
              {{ report.summary.periods_count }}
            </n-statistic>
            <n-text depth="3">{{ periodLabel }}</n-text>
          </n-card>
        </div>

        <div class="charts-grid">
          <n-card title="Volume dispensado por mês" class="chart-card">
            <ReportMonthlyChart :months="report.data" />
          </n-card>
          <n-card title="Participação por tipo de ração" class="chart-card">
            <ReportRationChart :months="report.data" />
          </n-card>
        </div>

        <n-card title="Exportar relatório">
          <n-space align="center" :wrap="true">
            <n-button
              type="primary"
              :loading="exporting === 'csv'"
              :disabled="!!exporting"
              @click="handleExport('csv')"
            >
              <template #icon>
                <n-icon><IconFileText /></n-icon>
              </template>
              Exportar CSV
            </n-button>
            <n-button
              type="primary"
              :loading="exporting === 'xlsx'"
              :disabled="!!exporting"
              @click="handleExport('xlsx')"
            >
              <template #icon>
                <n-icon><IconFileSpreadsheet /></n-icon>
              </template>
              Exportar Excel
            </n-button>
            <n-button
              type="primary"
              :loading="exporting === 'pdf'"
              :disabled="!!exporting"
              @click="handleExport('pdf')"
            >
              <template #icon>
                <n-icon><IconFileTypePdf /></n-icon>
              </template>
              Exportar PDF
            </n-button>
            <n-text depth="3">
              O arquivo usa exatamente os filtros do relatório exibido.
            </n-text>
          </n-space>
        </n-card>

        <n-card title="Detalhamento mensal" class="page-card">
          <div class="table-scroll">
            <table class="report-table">
              <thead>
                <tr>
                  <th>Mês</th>
                  <th>Tipo de Ração</th>
                  <th>Unidade</th>
                  <th class="num">Volume</th>
                  <th class="num">Distribuições</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="month in monthRows" :key="month.key">
                  <tr v-for="(ration, index) in month.rations" :key="`${month.key}-${ration.ration_id}`">
                    <td class="month-cell">{{ index === 0 ? month.label : '' }}</td>
                    <td>{{ ration.ration_name }}</td>
                    <td>{{ ration.unit }}</td>
                    <td class="num">{{ formatVolume(ration.volume) }} {{ ration.unit }}</td>
                    <td class="num">{{ ration.distribution_count }}</td>
                  </tr>
                  <tr
                    v-for="subtotal in month.subtotals"
                    :key="`${month.key}-sub-${subtotal.unit}`"
                    class="subtotal-row"
                  >
                    <td class="month-cell">{{ month.label }}</td>
                    <td colspan="2">Subtotal do mês ({{ subtotal.unit }})</td>
                    <td class="num">{{ formatVolume(subtotal.volume) }} {{ subtotal.unit }}</td>
                    <td class="num">{{ subtotal.distributions }}</td>
                  </tr>
                </template>
              </tbody>
              <tfoot>
                <tr v-for="total in unitTotals" :key="`total-${total.unit}`" class="total-row">
                  <td colspan="2">TOTAL ({{ total.unit }})</td>
                  <td>{{ total.unit }}</td>
                  <td class="num">{{ formatVolume(total.volume) }} {{ total.unit }}</td>
                  <td class="num">{{ total.distributions }}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </n-card>
      </template>

      <n-card v-else-if="!loading && report" class="page-card">
        <n-empty description="Nenhum dado encontrado para o período e filtros informados." />
      </n-card>
    </n-space>
  </page-wrapper>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { NButton, NCard, NDivider, NEmpty, NH1, NIcon, NSpace, NStatistic, NText, useMessage } from 'naive-ui'
import { IconFileSpreadsheet, IconFileText, IconFileTypePdf } from '@tabler/icons-vue'
import ReportFilters from '~/components/reports/ReportFilters.vue'
import ReportMonthlyChart from '~/components/reports/ReportMonthlyChart.vue'
import ReportRationChart from '~/components/reports/ReportRationChart.vue'
import { rationStockService } from '~/services/rationStockService'
import { reportService } from '~/services/reportService'
import type { DistributionVolumeReport, ReportExportFormat } from '~/models/reportModel'
import type { ReportFilterValues } from '~/utils/reportFilters'
import {
  defaultReportFilters,
  formatIsoToBr,
  formatMonthLabel,
  formatVolume,
} from '~/utils/reportFilters'

const message = useMessage()

const filters = ref<ReportFilterValues>(defaultReportFilters())
const appliedFilters = ref<ReportFilterValues>({ ...filters.value })
const rationTypes = ref<{ id: number; name: string }[]>([])
const report = ref<DistributionVolumeReport | null>(null)
const loading = ref(false)
const pageLoading = ref(true)
const exporting = ref<ReportExportFormat | null>(null)

const rationNameById = computed(() => new Map(rationTypes.value.map(ration => [ration.id, ration.name])))

const unitTotals = computed(() =>
  Object.entries(report.value?.summary.totals_by_unit ?? {}).map(([unit, totals]) => ({ unit, ...totals })),
)

const monthRows = computed(() =>
  (report.value?.data ?? []).map(month => ({
    key: month.month_year,
    label: formatMonthLabel(month.month, month.year),
    rations: month.rations ?? [],
    subtotals: Object.entries(month.totals_by_unit_month ?? {}).map(([unit, totals]) => ({ unit, ...totals })),
  })),
)

const periodLabel = computed(() => {
  const values = appliedFilters.value
  const period = `${formatIsoToBr(values.startDate)} a ${formatIsoToBr(values.endDate)}`
  if (values.rationId === null) return `${period} · Todas as categorias`
  const rationName = rationNameById.value.get(values.rationId) ?? `Categoria #${values.rationId}`
  return `${period} · ${rationName}`
})

async function loadReport(values: ReportFilterValues) {
  loading.value = true
  try {
    const result = await reportService.getVolumeByMonth({
      startDate: values.startDate,
      endDate: values.endDate,
      rationId: values.rationId,
    })
    report.value = result
    appliedFilters.value = { ...values }
  } catch (error) {
    message.error(error instanceof Error ? error.message : 'Erro ao gerar relatório')
  } finally {
    loading.value = false
    pageLoading.value = false
  }
}

function handleSubmit(values: ReportFilterValues) {
  loadReport(values)
}

async function handleExport(format: ReportExportFormat) {
  exporting.value = format
  try {
    const { blob, filename } = await reportService.exportVolumeByMonth(format, {
      startDate: appliedFilters.value.startDate,
      endDate: appliedFilters.value.endDate,
      rationId: appliedFilters.value.rationId,
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    message.success(`Arquivo ${filename} gerado`)
  } catch (error) {
    message.error(error instanceof Error ? error.message : 'Erro ao exportar relatório')
  } finally {
    exporting.value = null
  }
}

onMounted(async () => {
  try {
    const stocks = await rationStockService.getAll()
    rationTypes.value = stocks.map(stock => ({ id: stock.id, name: stock.name }))
  } catch {
    // A lista de categorias é opcional: o relatório continua com "Todas as categorias".
  }
  await loadReport(filters.value)
})
</script>

<style scoped>
.page-header {
  color: #f77800;
  margin: 0;
}

.page-header h1 {
  margin: 0;
}

.divider {
  width: 100px;
  margin: 0;
  background-color: #f77800;
}

.totals-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.total-card {
  min-width: 0;
}

.charts-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.chart-card {
  min-width: 0;
}

.page-card {
  margin-top: 8px;
}

.table-scroll {
  overflow-x: auto;
}

.report-table {
  width: 100%;
  min-width: 640px;
  border-collapse: collapse;
  font-size: 14px;
}

.report-table th {
  padding: 10px 12px;
  background: #fafafa;
  border-bottom: 1px solid #e8e8e8;
  font-weight: 600;
  text-align: left;
  color: #333;
}

.report-table td {
  padding: 8px 12px;
  border-bottom: 1px solid #f0f0f0;
  vertical-align: top;
}

.report-table .num {
  text-align: right;
  white-space: nowrap;
}

.report-table .month-cell {
  white-space: nowrap;
  font-weight: 600;
  color: #555;
}

.subtotal-row td {
  background: #fafafa;
  font-weight: 600;
}

.total-row td {
  background: #fff1dc;
  font-weight: 700;
}

@media (max-width: 1100px) {
  .charts-grid {
    grid-template-columns: 1fr;
  }
}
</style>
