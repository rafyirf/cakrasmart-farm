<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import * as echarts from 'echarts'
import type { SensorKind } from '@/types/database'
import type { OperationalThresholds, SensorReadingRow } from '@/services/monitoring'

const props = defineProps<{
  readings: SensorReadingRow[]
  metric: SensorKind
  timezone: string
  thresholds: OperationalThresholds
}>()

const chartEl = ref<HTMLDivElement | null>(null)
let chart: echarts.ECharts | null = null
let resizeObserver: ResizeObserver | null = null

const METRIC_META: Record<SensorKind, { label: string; unit: string; color: string; min?: number; max?: number }> = {
  temperature: { label: 'Suhu Air', unit: '°C', color: '#064E4E' },
  ph: { label: 'pH', unit: 'pH', color: '#0D9488', min: 0, max: 14 },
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

function buildMarkLines(): Array<{ yAxis: number; name: string; lineStyle: { color: string; type: 'dashed'; width: number } }> {
  const lines: Array<{ yAxis: number; name: string; lineStyle: { color: string; type: 'dashed'; width: number } }> = []
  if (props.metric === 'temperature') {
    lines.push(
      { yAxis: props.thresholds.temperatureMin, name: 'Batas bawah', lineStyle: { color: '#B54708', type: 'dashed', width: 1 } },
      { yAxis: props.thresholds.temperatureMax, name: 'Batas atas', lineStyle: { color: '#B54708', type: 'dashed', width: 1 } },
    )
  } else if (props.metric === 'ph') {
    lines.push(
      { yAxis: props.thresholds.phMin, name: 'Batas bawah', lineStyle: { color: '#B54708', type: 'dashed', width: 1 } },
      { yAxis: props.thresholds.phMax, name: 'Batas atas', lineStyle: { color: '#B54708', type: 'dashed', width: 1 } },
    )
  } else if (props.metric === 'tds' && props.thresholds.tdsBaseline !== null && props.thresholds.tdsBaseline > 0) {
    lines.push({
      yAxis: props.thresholds.tdsBaseline,
      name: 'Baseline',
      lineStyle: { color: '#0D9488', type: 'dashed', width: 1 },
    })
  }
  return lines
}

function renderChart() {
  if (!chart) return
  const meta = METRIC_META[props.metric]

  const points: Array<[string, number | null]> = props.readings.map((row) => {
    const raw = row[props.metric]
    const status = row.parameter_status?.[props.metric]
    // Preserve gaps: never plot invalid/error/uncalibrated values or interpolate across nulls
    if (raw === null || raw === undefined || status === 'error' || status === 'uncalibrated') {
      return [row.measured_at, null]
    }
    const num = Number(raw)
    return [row.measured_at, Number.isFinite(num) ? num : null]
  })

  const markLines = buildMarkLines()

  const option: echarts.EChartsOption = {
    animation: false,
    grid: { top: 28, right: 20, bottom: 32, left: 48 },
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#FFFFFF',
      borderColor: '#E4E7EC',
      borderWidth: 1,
      textStyle: { color: '#101828', fontSize: 12, fontFamily: 'Inter, sans-serif' },
      formatter(params: unknown) {
        const list = Array.isArray(params) ? params : [params]
        const first = list[0] as { data?: [string, number | null] } | undefined
        if (!first?.data) return ''
        const [ts, val] = first.data
        const valText = val === null ? '— (data tidak valid)' : `${val} ${meta.unit}`
        return `<div style="font-variant-numeric:tabular-nums"><div style="color:#667085;font-size:11px">${formatAxisTime(ts)} WIB</div><div style="font-weight:600;margin-top:2px;color:#064E4E">${meta.label}: ${valText}</div></div>`
      },
    },
    xAxis: {
      type: 'time',
      axisLine: { lineStyle: { color: '#E4E7EC' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#667085',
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
      nameTextStyle: { color: '#667085', fontSize: 11 },
      min: meta.min,
      max: meta.max,
      splitLine: { lineStyle: { color: '#F2F4F7' } },
      axisLabel: { color: '#667085', fontSize: 11 },
    },
    series: [
      {
        name: meta.label,
        type: 'line',
        data: points,
        connectNulls: false,
        showSymbol: points.length <= 36,
        symbolSize: 5,
        lineStyle: { color: meta.color, width: 2 },
        itemStyle: { color: meta.color },
        markLine:
          markLines.length > 0
            ? {
                symbol: 'none',
                silent: true,
                label: { show: true, position: 'insideEndTop', fontSize: 10, color: '#667085' },
                data: markLines,
              }
            : undefined,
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

watch(() => [props.readings, props.metric, props.timezone, props.thresholds], renderChart, { deep: true })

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
