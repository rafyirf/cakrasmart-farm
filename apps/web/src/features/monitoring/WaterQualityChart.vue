<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import * as echarts from 'echarts'
import type { SensorKind } from '@/types/database'
import type { SensorReadingRow } from '@/services/monitoring'

const props = defineProps<{
  readings: SensorReadingRow[]
  metric: SensorKind
  timezone: string
}>()

const chartEl = ref<HTMLDivElement | null>(null)
let chart: echarts.ECharts | null = null
let resizeObserver: ResizeObserver | null = null

const METRIC_META: Record<SensorKind, { label: string; unit: string; color: string; min?: number; max?: number }> = {
  temperature: { label: 'Suhu Air', unit: '°C', color: '#2563EB' },
  ph: { label: 'pH', unit: 'pH', color: '#142C3D', min: 0, max: 14 },
  tds: { label: 'TDS', unit: 'ppm', color: '#0F766E', min: 0 },
}

function formatAxisTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: props.timezone,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)
}

function renderChart() {
  if (!chart) return
  const meta = METRIC_META[props.metric]

  const points: Array<[string, number | null]> = props.readings.map((row) => {
    const raw = row[props.metric]
    const status = row.parameter_status?.[props.metric]
    // Preserve gaps: NEVER plot invalid/error/uncalibrated values or interpolate across nulls
    if (raw === null || raw === undefined || status === 'error' || status === 'uncalibrated') {
      return [row.measured_at, null]
    }
    const num = Number(raw)
    return [row.measured_at, Number.isFinite(num) ? num : null]
  })

  const option: echarts.EChartsOption = {
    animation: false,
    grid: { top: 24, right: 16, bottom: 32, left: 48 },
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#FFFFFF',
      borderColor: '#E2E8F0',
      borderWidth: 1,
      textStyle: { color: '#0F172A', fontSize: 12, fontFamily: 'Inter, sans-serif' },
      formatter(params: unknown) {
        const list = Array.isArray(params) ? params : [params]
        const first = list[0] as { data?: [string, number | null] } | undefined
        if (!first?.data) return ''
        const [ts, val] = first.data
        const valText = val === null ? '— (invalid/gap)' : `${val} ${meta.unit}`
        return `<div style="font-variant-numeric:tabular-nums"><div style="color:#64748B;font-size:11px">${formatAxisTime(ts)} WIB</div><div style="font-weight:600;margin-top:2px">${meta.label}: ${valText}</div></div>`
      },
    },
    xAxis: {
      type: 'time',
      axisLine: { lineStyle: { color: '#E2E8F0' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#64748B',
        fontSize: 11,
        formatter: (value: number) =>
          new Intl.DateTimeFormat('id-ID', {
            timeZone: props.timezone,
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }).format(new Date(value)),
      },
    },
    yAxis: {
      type: 'value',
      name: meta.unit,
      nameTextStyle: { color: '#64748B', fontSize: 11 },
      min: meta.min,
      max: meta.max,
      splitLine: { lineStyle: { color: '#F1F5F9' } },
      axisLabel: { color: '#64748B', fontSize: 11 },
    },
    series: [
      {
        name: meta.label,
        type: 'line',
        data: points,
        connectNulls: false,
        showSymbol: points.length <= 40,
        symbolSize: 5,
        lineStyle: { color: meta.color, width: 2 },
        itemStyle: { color: meta.color },
      },
    ],
  }

  chart.setOption(option, true)
}

onMounted(() => {
  if (!chartEl.value) return
  chart = echarts.init(chartEl.value)
  renderChart()

  resizeObserver = new ResizeObserver(() => {
    chart?.resize()
  })
  resizeObserver.observe(chartEl.value)
})

watch(() => [props.readings, props.metric, props.timezone], renderChart, { deep: true })

onUnmounted(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div ref="chartEl" class="h-[280px] w-full" aria-label="Grafik historis kualitas air" />
</template>
