'use client'

import { useEffect, useRef } from 'react'
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js'
import type { ReportMonth } from './report-types'

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend, DoughnutController, ArcElement)

const UNIT_COLORS = ['#f77800', '#2f7ed8', '#2e9e5b', '#8e44ad', '#c0392b', '#16a085']
const RATION_COLORS = ['#f77800', '#2f7ed8', '#2e9e5b', '#8e44ad', '#c0392b', '#16a085', '#d35400', '#7f8c8d']

function formatVolume(value: number): string {
  return Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function monthLabel(month: ReportMonth): string {
  return `${String(month.month).padStart(2, '0')}/${month.year}`
}

export function MonthlyVolumeChart({ months }: { months: ReportMonth[] }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const chartRef = useRef<Chart | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ordered = [...months].sort((a, b) => a.month_year.localeCompare(b.month_year))
    const labels = ordered.map(monthLabel)
    const units = Array.from(new Set(ordered.flatMap(month => Object.keys(month.totals_by_unit_month || {}))))
    const datasets = units.map((unit, index) => ({
      label: `Volume (${unit})`,
      data: ordered.map(month => Number((month.totals_by_unit_month?.[unit]?.volume ?? 0).toFixed(2))),
      backgroundColor: UNIT_COLORS[index % UNIT_COLORS.length],
      borderRadius: 4,
      maxBarThickness: 56,
    }))

    chartRef.current?.destroy()
    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: datasets.length > 1, position: 'bottom' },
          tooltip: {
            callbacks: {
              label: (context) => `${context.dataset.label}: ${formatVolume(Number(context.raw))}`,
            },
          },
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            beginAtZero: true,
            title: { display: true, text: units.length === 1 ? `Volume (${units[0]})` : 'Volume' },
            ticks: { callback: (value) => Number(value).toLocaleString('pt-BR') },
          },
        },
      },
    })

    return () => {
      chartRef.current?.destroy()
      chartRef.current = null
    }
  }, [months])

  return (
    <div className="chart-wrap">
      <canvas ref={canvasRef} />
    </div>
  )
}

export function RationShareChart({ months }: { months: ReportMonth[] }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const chartRef = useRef<Chart | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const totals = new Map<string, number>()
    for (const month of months) {
      for (const ration of month.rations || []) {
        const key = `${ration.ration_name} (${ration.unit})`
        totals.set(key, (totals.get(key) ?? 0) + ration.volume)
      }
    }
    const entries = Array.from(totals.entries())
    const grandTotal = entries.reduce((sum, [, volume]) => sum + volume, 0)

    chartRef.current?.destroy()
    chartRef.current = new Chart(canvas, {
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

    return () => {
      chartRef.current?.destroy()
      chartRef.current = null
    }
  }, [months])

  return (
    <div className="chart-wrap">
      <canvas ref={canvasRef} />
    </div>
  )
}
