<template>
  <div class="chart-wrapper">
    <canvas ref="canvasRef" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js'
import type { ReportMonth } from '~/models/reportModel'
import { formatMonthLabel, formatVolume } from '~/utils/reportFilters'

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend)

const props = defineProps<{ months: ReportMonth[] }>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
let chart: Chart | null = null

const UNIT_COLORS = ['#f77800', '#2f7ed8', '#2e9e5b', '#8e44ad', '#c0392b', '#16a085']

function buildChart() {
  if (!canvasRef.value) return null

  const months = [...props.months].sort((a, b) => a.month_year.localeCompare(b.month_year))
  const labels = months.map(month => formatMonthLabel(month.month, month.year))
  const units = Array.from(
    new Set(months.flatMap(month => Object.keys(month.totals_by_unit_month || {}))),
  )

  const datasets = units.map((unit, index) => ({
    label: `Volume (${unit})`,
    data: months.map(month => Number((month.totals_by_unit_month?.[unit]?.volume ?? 0).toFixed(2))),
    backgroundColor: UNIT_COLORS[index % UNIT_COLORS.length],
    borderRadius: 4,
    maxBarThickness: 56,
  }))

  return new Chart(canvasRef.value, {
    type: 'bar',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: datasets.length > 1, position: 'bottom' },
        tooltip: {
          callbacks: {
            label: context => `${context.dataset.label}: ${formatVolume(Number(context.raw))}`,
          },
        },
      },
      scales: {
        x: { grid: { display: false } },
        y: {
          beginAtZero: true,
          title: { display: true, text: units.length === 1 ? `Volume (${units[0]})` : 'Volume' },
          ticks: { callback: value => Number(value).toLocaleString('pt-BR') },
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
