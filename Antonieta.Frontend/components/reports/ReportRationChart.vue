<template>
  <div class="chart-wrapper">
    <canvas ref="canvasRef" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArcElement, Chart, DoughnutController, Legend, Tooltip } from 'chart.js'
import type { ReportMonth } from '~/models/reportModel'
import { formatVolume } from '~/utils/reportFilters'

Chart.register(DoughnutController, ArcElement, Tooltip, Legend)

const props = defineProps<{ months: ReportMonth[] }>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
let chart: Chart | null = null

const RATION_COLORS = ['#f77800', '#2f7ed8', '#2e9e5b', '#8e44ad', '#c0392b', '#16a085', '#d35400', '#7f8c8d']

function buildTotals() {
  const totals = new Map<string, number>()
  for (const month of props.months) {
    for (const ration of month.rations || []) {
      const key = `${ration.ration_name} (${ration.unit})`
      totals.set(key, (totals.get(key) ?? 0) + ration.volume)
    }
  }
  return Array.from(totals.entries())
}

function buildChart() {
  if (!canvasRef.value) return null

  const entries = buildTotals()
  const grandTotal = entries.reduce((sum, [, volume]) => sum + volume, 0)

  return new Chart(canvasRef.value, {
    type: 'doughnut',
    data: {
      labels: entries.map(([label]) => label),
      datasets: [
        {
          data: entries.map(([, volume]) => Number(volume.toFixed(2))),
          backgroundColor: entries.map((_, index) => RATION_COLORS[index % RATION_COLORS.length]),
          borderWidth: 1,
          borderColor: '#ffffff',
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '58%',
      plugins: {
        legend: { position: 'bottom' },
        tooltip: {
          callbacks: {
            label: (context) => {
              const value = Number(context.raw)
              const share = grandTotal > 0 ? (value / grandTotal) * 100 : 0
              return `${context.label}: ${formatVolume(value)} (${share.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)`
            },
          },
        },
      },
    },
  })
}

function renderChart() {
  chart?.destroy()
  chart = buildChart()
}

onMounted(renderChart)
watch(() => props.months, renderChart, { deep: true })
onBeforeUnmount(() => {
  chart?.destroy()
  chart = null
})
</script>

<style scoped>
.chart-wrapper {
  position: relative;
  width: 100%;
  height: 300px;
}
</style>
