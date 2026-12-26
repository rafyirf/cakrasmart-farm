<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  RotateCw,
  Radio,
  Activity,
  Waves,
  Wifi,
  WifiOff,
  AlertTriangle,
  SlidersHorizontal,
} from '@lucide/vue'
import type { RealtimeChannel } from '@supabase/supabase-js'
import {
  computeHistoryStats,
  DEFAULT_THRESHOLDS,
  evaluateConnectionState,
  evaluateParameter,
  fetchMonitoringSnapshot,
  fetchPondHistory,
  loadStoredThresholds,
  RANGE_OPTIONS,
  saveStoredThresholds,
  subscribePondLatest,
  type HistoryRangeKey,
  type OperationalThresholds,
  type SensorReadingRow,
  type WaterQualityLevel,
} from '@/services/monitoring'
import { normalizeError } from '@/services/errors'
import { useFarmStore } from '@/stores/farm'
import { useUiStore } from '@/stores/ui'
import { formatDateTime, formatNumber, formatRelativeAge } from '@/composables/useFormatting'
import type { PondLatestRow, PondRow, SensorKind } from '@/types/database'
import type { AppError } from '@/types/domain'
import KpiCard from '@/components/ui/KpiCard.vue'
import StatusChip from '@/components/ui/StatusChip.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import WaterQualityChart from '@/features/monitoring/WaterQualityChart.vue'

const farm = useFarmStore()
const ui = useUiStore()

const loading = ref(false)
const historyLoading = ref(false)
const error = ref<AppError | null>(null)
const historyError = ref<AppError | null>(null)
const ponds = ref<PondRow[]>([])
const latestMap = ref<Map<string, PondLatestRow>>(new Map())
const selectedPondId = ref<string>('')
const selectedMetric = ref<SensorKind>('temperature')
const selectedRange = ref<HistoryRangeKey>('24h')
const readings = ref<SensorReadingRow[]>([])
const realtimeStatus = ref<string>('CONNECTING')
const nowMs = ref(Date.now())
const showThresholdConfig = ref(false)
const thresholds = ref<OperationalThresholds>({ ...DEFAULT_THRESHOLDS })

// Editable threshold draft inputs
const draftTempMin = ref(String(DEFAULT_THRESHOLDS.temperatureMin))
const draftTempMax = ref(String(DEFAULT_THRESHOLDS.temperatureMax))
const draftPhMin = ref(String(DEFAULT_THRESHOLDS.phMin))
const draftPhMax = ref(String(DEFAULT_THRESHOLDS.phMax))
const draftTdsBaseline = ref('')
const draftTdsDev = ref(String(DEFAULT_THRESHOLDS.tdsDeviationPct))

let channel: RealtimeChannel | null = null
let tickTimer: number | null = null
let pollTimer: number | null = null

const metricTabs: Array<{ key: SensorKind; label: string; unit: string; decimals: number }> = [
  { key: 'temperature', label: 'Suhu', unit: '°C', decimals: 1 },
  { key: 'ph', label: 'pH', unit: 'pH', decimals: 2 },
  { key: 'tds', label: 'TDS', unit: 'ppm', decimals: 0 },
]

const activeMetricMeta = computed(
  () => metricTabs.find((m) => m.key === selectedMetric.value) ?? metricTabs[0]!,
)

const selectedPond = computed(() => ponds.value.find((p) => p.id === selectedPondId.value) ?? null)

const stats = computed(() => computeHistoryStats(readings.value, selectedMetric.value))

function getPondThresholds(pondId: string): OperationalThresholds {
  if (!farm.currentFarmId) return DEFAULT_THRESHOLDS
  return loadStoredThresholds(farm.currentFarmId, pondId)
}

function syncThresholdsForSelection() {
  if (!farm.currentFarmId || !selectedPondId.value) {
    thresholds.value = { ...DEFAULT_THRESHOLDS }
  } else {
    thresholds.value = loadStoredThresholds(farm.currentFarmId, selectedPondId.value)
  }
  draftTempMin.value = String(thresholds.value.temperatureMin)
  draftTempMax.value = String(thresholds.value.temperatureMax)
  draftPhMin.value = String(thresholds.value.phMin)
  draftPhMax.value = String(thresholds.value.phMax)
  draftTdsBaseline.value = thresholds.value.tdsBaseline !== null ? String(thresholds.value.tdsBaseline) : ''
  draftTdsDev.value = String(thresholds.value.tdsDeviationPct)
}

function applyThresholds() {
  if (!farm.currentFarmId || !selectedPondId.value) return
  const tMin = Number(draftTempMin.value)
  const tMax = Number(draftTempMax.value)
  const pMin = Number(draftPhMin.value)
  const pMax = Number(draftPhMax.value)
  const tdsBase = draftTdsBaseline.value.trim() ? Number(draftTdsBaseline.value) : null
  const tdsDev = Number(draftTdsDev.value)

  if (!Number.isFinite(tMin) || !Number.isFinite(tMax) || tMin >= tMax) {
    ui.pushToast('Rentang suhu tidak valid (batas bawah harus lebih kecil dari batas atas).', 'warn')
    return
  }
  if (!Number.isFinite(pMin) || !Number.isFinite(pMax) || pMin < 0 || pMax > 14 || pMin >= pMax) {
    ui.pushToast('Rentang pH tidak valid (0–14).', 'warn')
    return
  }

  const next: OperationalThresholds = {
    temperatureMin: tMin,
    temperatureMax: tMax,
    phMin: pMin,
    phMax: pMax,
    tdsBaseline: tdsBase !== null && Number.isFinite(tdsBase) && tdsBase > 0 ? tdsBase : null,
    tdsDeviationPct: Number.isFinite(tdsDev) && tdsDev > 0 ? tdsDev : 20,
  }
  thresholds.value = next
  saveStoredThresholds(farm.currentFarmId, selectedPondId.value, next)
  showThresholdConfig.value = false
  ui.pushToast('Batas operasional grafik diperbarui.', 'ok')
}

function resetThresholds() {
  if (!farm.currentFarmId || !selectedPondId.value) return
  thresholds.value = { ...DEFAULT_THRESHOLDS }
  saveStoredThresholds(farm.currentFarmId, selectedPondId.value, thresholds.value)
  syncThresholdsForSelection()
  ui.pushToast('Batas operasional dikembalikan ke standar awal.', 'info')
}

// Summary counters
const onlineDevicesCount = computed(() => {
  const deviceStates = new Map<string, boolean>()
  for (const latest of latestMap.value.values()) {
    const state = evaluateConnectionState(latest, nowMs.value)
    const isOnline = state === 'live' || state === 'simulated'
    deviceStates.set(latest.device_id, (deviceStates.get(latest.device_id) ?? false) || isOnline)
  }
  let count = 0
  for (const online of deviceStates.values()) {
    if (online) count++
  }
  return count
})

const offlineDevicesCount = computed(() => {
  const deviceStates = new Map<string, boolean>()
  for (const latest of latestMap.value.values()) {
    const state = evaluateConnectionState(latest, nowMs.value)
    const isOnline = state === 'live' || state === 'simulated'
    deviceStates.set(latest.device_id, (deviceStates.get(latest.device_id) ?? false) || isOnline)
  }
  let count = 0
  for (const online of deviceStates.values()) {
    if (!online) count++
  }
  return count
})

function pondNeedsAttention(pondId: string): boolean {
  const latest = latestMap.value.get(pondId)
  if (!latest) return false
  const conn = evaluateConnectionState(latest, nowMs.value)
  if (conn === 'offline' || conn === 'stale') return true
  const th = pondId === selectedPondId.value ? thresholds.value : getPondThresholds(pondId)
  return (['temperature', 'ph', 'tds'] as SensorKind[]).some((k) => {
    const ev = evaluateParameter(k, latest, nowMs.value, th)
    return ev.sensorStatus === 'error' || ev.sensorStatus === 'uncalibrated' || ev.waterStatus === 'warning' || ev.waterStatus === 'critical'
  })
}

const attentionCount = computed(
  () => ponds.value.filter((p) => pondNeedsAttention(p.id)).length,
)

function connectionMeta(pondId: string): {
  tone: 'ok' | 'warn' | 'danger' | 'stale' | 'neutral'
  label: string
} {
  const state = evaluateConnectionState(latestMap.value.get(pondId), nowMs.value)
  switch (state) {
    case 'live':
      return { tone: 'ok', label: 'Online' }
    case 'stale':
      return { tone: 'stale', label: 'Data lama' }
    case 'offline':
      return { tone: 'danger', label: 'Offline' }
    case 'simulated':
      return { tone: 'warn', label: 'Simulasi' }
    default:
      return { tone: 'neutral', label: 'Belum terhubung' }
  }
}

function waterIndicator(level: WaterQualityLevel): { color: string; label: string } {
  switch (level) {
    case 'normal':
      return { color: 'bg-ok', label: 'Normal' }
    case 'warning':
      return { color: 'bg-warn', label: 'Waspada' }
    case 'critical':
      return { color: 'bg-danger', label: 'Kritis' }
    default:
      return { color: 'bg-border-strong', label: '—' }
  }
}

function sensorMeta(status: string): { text: string; className: string } {
  switch (status) {
    case 'valid':
      return { text: 'Valid', className: 'text-ok' }
    case 'error':
      return { text: 'Error sensor', className: 'text-danger' }
    case 'uncalibrated':
      return { text: 'Perlu kalibrasi', className: 'text-warn' }
    case 'stale':
      return { text: 'Data lama', className: 'text-muted' }
    default:
      return { text: 'Kosong', className: 'text-subtle' }
  }
}

const realtimeMeta = computed<{ tone: 'ok' | 'warn' | 'stale'; label: string }>(() => {
  if (realtimeStatus.value === 'SUBSCRIBED') return { tone: 'ok', label: 'Langsung' }
  if (realtimeStatus.value === 'CHANNEL_ERROR' || realtimeStatus.value === 'TIMED_OUT') {
    return { tone: 'warn', label: 'Pembaruan berkala' }
  }
  return { tone: 'stale', label: 'Menghubungkan' }
})

async function loadSnapshot() {
  const farmId = farm.currentFarmId
  if (!farmId) return
  loading.value = true
  error.value = null
  try {
    const snap = await fetchMonitoringSnapshot(farmId)
    ponds.value = snap.ponds
    const nextMap = new Map<string, PondLatestRow>()
    for (const row of snap.latest) nextMap.set(row.pond_id, row)
    latestMap.value = nextMap

    // Default selection: prefer a pond with available telemetry
    if (ponds.value.length > 0 && !ponds.value.some((p) => p.id === selectedPondId.value)) {
      const withTelemetry = ponds.value.find((p) => nextMap.has(p.id))
      selectedPondId.value = (withTelemetry ?? ponds.value[0]!).id
      syncThresholdsForSelection()
    }
  } catch (err) {
    error.value = normalizeError(err)
  } finally {
    loading.value = false
  }
}

async function loadHistory() {
  const farmId = farm.currentFarmId
  if (!farmId || !selectedPondId.value) {
    readings.value = []
    return
  }
  historyLoading.value = true
  historyError.value = null
  try {
    readings.value = await fetchPondHistory(farmId, selectedPondId.value, selectedRange.value)
  } catch (err) {
    historyError.value = normalizeError(err)
  } finally {
    historyLoading.value = false
  }
}

function setupRealtime() {
  cleanupRealtime()
  const farmId = farm.currentFarmId
  if (!farmId) return
  channel = subscribePondLatest(
    farmId,
    (row) => {
      const next = new Map(latestMap.value)
      next.set(row.pond_id, row)
      latestMap.value = next
    },
    (status) => {
      realtimeStatus.value = status
    },
  )
}

function cleanupRealtime() {
  if (channel) {
    void channel.unsubscribe()
    channel = null
  }
}

async function refreshAll() {
  await loadSnapshot()
  await loadHistory()
}

watch(
  () => farm.currentFarmId,
  () => {
    selectedPondId.value = ''
    void loadSnapshot().then(loadHistory)
    setupRealtime()
  },
)

watch(selectedPondId, () => {
  syncThresholdsForSelection()
  void loadHistory()
})

watch(selectedRange, () => {
  void loadHistory()
})

onMounted(() => {
  void loadSnapshot().then(loadHistory)
  setupRealtime()

  tickTimer = window.setInterval(() => {
    nowMs.value = Date.now()
  }, 5_000)

  pollTimer = window.setInterval(() => {
    if (realtimeStatus.value !== 'SUBSCRIBED') {
      void loadSnapshot()
    }
  }, 15_000)
})

onUnmounted(() => {
  cleanupRealtime()
  if (tickTimer !== null) window.clearInterval(tickTimer)
  if (pollTimer !== null) window.clearInterval(pollTimer)
})
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div class="flex items-center gap-2.5">
          <h1 class="text-lg font-semibold tracking-tight text-ink">Live Monitoring</h1>
          <StatusChip :tone="realtimeMeta.tone" :label="realtimeMeta.label" />
        </div>
        <p class="mt-0.5 text-xs text-muted">
          Kualitas air per kolam dan riwayat pengukuran sensor.
        </p>
      </div>
      <BaseButton size="sm" :loading="loading || historyLoading" @click="refreshAll">
        <RotateCw :size="13" />
        <span>Muat ulang</span>
      </BaseButton>
    </div>

    <StateBanner v-if="error" tone="danger" :message="error.message" retryable @retry="refreshAll" />

    <!-- Summary Strip -->
    <section class="grid grid-cols-2 gap-4 xl:grid-cols-4">
      <KpiCard
        label="Total Kolam"
        :value="formatNumber(ponds.length, 0)"
        :icon="Waves"
        :loading="loading && ponds.length === 0"
      />
      <KpiCard
        label="Perangkat Online"
        :value="formatNumber(onlineDevicesCount, 0)"
        :icon="Wifi"
        :tone="onlineDevicesCount > 0 ? 'ok' : 'default'"
        :loading="loading && ponds.length === 0"
      />
      <KpiCard
        label="Perangkat Offline"
        :value="formatNumber(offlineDevicesCount, 0)"
        :icon="WifiOff"
        :tone="offlineDevicesCount > 0 ? 'danger' : 'default'"
        :loading="loading && ponds.length === 0"
      />
      <KpiCard
        label="Perlu Perhatian"
        :value="formatNumber(attentionCount, 0)"
        :icon="AlertTriangle"
        :tone="attentionCount > 0 ? 'warn' : 'default'"
        :loading="loading && ponds.length === 0"
      />
    </section>

    <!-- Pond Cards -->
    <div v-if="loading && ponds.length === 0" class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      <div v-for="i in 3" :key="i" class="card-surface h-36 animate-pulse p-4" />
    </div>

    <EmptyState
      v-else-if="ponds.length === 0"
      :icon="Activity"
      title="Belum ada kolam terdaftar"
      description="Tambahkan kolam terlebih dahulu untuk mulai memantau suhu, pH, dan TDS."
    >
      <template #action>
        <RouterLink to="/ponds">
          <BaseButton size="sm" variant="primary">Buka Daftar Kolam</BaseButton>
        </RouterLink>
      </template>
    </EmptyState>

    <template v-else>
      <section class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <button
          v-for="pond in ponds"
          :key="pond.id"
          type="button"
          class="card-surface p-4 text-left transition-colors cursor-pointer"
          :class="
            selectedPondId === pond.id
              ? '!border-brand ring-1 ring-brand/15'
              : 'hover:border-border-strong'
          "
          @click="selectedPondId = pond.id"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex items-baseline gap-2">
                <span class="text-sm font-semibold text-ink">{{ pond.code }}</span>
                <span class="truncate text-xs text-muted">{{ pond.name }}</span>
              </div>
              <p class="mt-0.5 text-[11px] text-subtle tabular-nums">
                <template v-if="latestMap.get(pond.id)">
                  Diperbarui {{ formatRelativeAge(latestMap.get(pond.id)?.measured_at, nowMs) }}
                </template>
                <template v-else>Menunggu data sensor</template>
              </p>
            </div>
            <StatusChip
              :tone="connectionMeta(pond.id).tone"
              :label="connectionMeta(pond.id).label"
            />
          </div>

          <div class="mt-4 grid grid-cols-3 gap-3 border-t border-border pt-3">
            <div v-for="metric in metricTabs" :key="metric.key" class="min-w-0">
              <div class="flex items-center justify-between gap-1 text-[11px] text-subtle">
                <span>{{ metric.label }}</span>
                <span
                  class="h-1.5 w-1.5 rounded-full shrink-0"
                  :class="
                    waterIndicator(
                      evaluateParameter(
                        metric.key,
                        latestMap.get(pond.id),
                        nowMs,
                        pond.id === selectedPondId ? thresholds : getPondThresholds(pond.id),
                      ).waterStatus,
                    ).color
                  "
                  :title="
                    waterIndicator(
                      evaluateParameter(
                        metric.key,
                        latestMap.get(pond.id),
                        nowMs,
                        pond.id === selectedPondId ? thresholds : getPondThresholds(pond.id),
                      ).waterStatus,
                    ).label
                  "
                />
              </div>
              <div class="mt-1 flex items-baseline gap-1">
                <span class="text-xl font-semibold tracking-tight text-ink tabular-nums leading-none">
                  {{
                    evaluateParameter(
                      metric.key,
                      latestMap.get(pond.id),
                      nowMs,
                      pond.id === selectedPondId ? thresholds : getPondThresholds(pond.id),
                    ).value !== null
                      ? formatNumber(
                          evaluateParameter(
                            metric.key,
                            latestMap.get(pond.id),
                            nowMs,
                            pond.id === selectedPondId ? thresholds : getPondThresholds(pond.id),
                          ).value,
                          metric.decimals,
                        )
                      : '—'
                  }}
                </span>
                <span class="text-[11px] text-subtle">{{ metric.unit }}</span>
              </div>
              <div
                class="mt-1 text-[10px] font-medium truncate"
                :class="
                  sensorMeta(
                    evaluateParameter(
                      metric.key,
                      latestMap.get(pond.id),
                      nowMs,
                      pond.id === selectedPondId ? thresholds : getPondThresholds(pond.id),
                    ).sensorStatus,
                  ).className
                "
              >
                {{
                  sensorMeta(
                    evaluateParameter(
                      metric.key,
                      latestMap.get(pond.id),
                      nowMs,
                      pond.id === selectedPondId ? thresholds : getPondThresholds(pond.id),
                    ).sensorStatus,
                  ).text
                }}
              </div>
            </div>
          </div>
        </button>
      </section>

      <!-- Historical Chart Section -->
      <section class="card-surface overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div class="min-w-0">
            <h2 class="text-sm font-semibold text-ink">
              Riwayat Pengukuran
              <span v-if="selectedPond" class="font-medium text-muted">
                · {{ selectedPond.code }} ({{ selectedPond.name }})
              </span>
            </h2>
            <p class="mt-0.5 text-[11px] text-subtle">
              Rata-rata interval 5 menit. Celah data kosong atau sensor error tidak diinterpolasi.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <!-- Metric switcher -->
            <div class="inline-flex rounded-[6px] border border-border bg-canvas p-0.5">
              <button
                v-for="tab in metricTabs"
                :key="tab.key"
                type="button"
                class="rounded-[5px] px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors"
                :class="
                  selectedMetric === tab.key
                    ? 'bg-surface text-brand border border-border shadow-xs'
                    : 'text-muted hover:text-ink border border-transparent'
                "
                @click="selectedMetric = tab.key"
              >
                {{ tab.label }}
              </button>
            </div>

            <!-- Range filter -->
            <div class="inline-flex rounded-[6px] border border-border bg-canvas p-0.5">
              <button
                v-for="r in RANGE_OPTIONS"
                :key="r.key"
                type="button"
                class="rounded-[5px] px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors"
                :class="
                  selectedRange === r.key
                    ? 'bg-surface text-brand border border-border shadow-xs'
                    : 'text-muted hover:text-ink border border-transparent'
                "
                @click="selectedRange = r.key"
              >
                {{ r.label }}
              </button>
            </div>

            <BaseButton
              size="sm"
              :variant="showThresholdConfig ? 'primary' : 'secondary'"
              @click="showThresholdConfig = !showThresholdConfig"
            >
              <SlidersHorizontal :size="13" />
              <span>Batas</span>
            </BaseButton>
          </div>
        </div>

        <!-- Configurable Operational Thresholds Bar -->
        <div
          v-if="showThresholdConfig"
          class="border-b border-border bg-canvas px-5 py-3"
        >
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 items-end">
            <div>
              <label class="mb-1 block text-[11px] font-medium text-muted">Suhu Min (°C)</label>
              <input v-model="draftTempMin" type="number" step="0.5" class="h-8 w-full rounded-[6px] border border-border bg-surface px-2 text-xs tabular-nums" />
            </div>
            <div>
              <label class="mb-1 block text-[11px] font-medium text-muted">Suhu Maks (°C)</label>
              <input v-model="draftTempMax" type="number" step="0.5" class="h-8 w-full rounded-[6px] border border-border bg-surface px-2 text-xs tabular-nums" />
            </div>
            <div>
              <label class="mb-1 block text-[11px] font-medium text-muted">pH Min</label>
              <input v-model="draftPhMin" type="number" step="0.1" min="0" max="14" class="h-8 w-full rounded-[6px] border border-border bg-surface px-2 text-xs tabular-nums" />
            </div>
            <div>
              <label class="mb-1 block text-[11px] font-medium text-muted">pH Maks</label>
              <input v-model="draftPhMax" type="number" step="0.1" min="0" max="14" class="h-8 w-full rounded-[6px] border border-border bg-surface px-2 text-xs tabular-nums" />
            </div>
            <div>
              <label class="mb-1 block text-[11px] font-medium text-muted">Baseline TDS (ppm)</label>
              <input v-model="draftTdsBaseline" type="number" step="10" min="0" placeholder="Opsional" class="h-8 w-full rounded-[6px] border border-border bg-surface px-2 text-xs tabular-nums" />
            </div>
            <div class="flex gap-2">
              <BaseButton size="sm" variant="primary" class="flex-1" @click="applyThresholds">
                Terapkan
              </BaseButton>
              <BaseButton size="sm" variant="secondary" @click="resetThresholds">
                Reset
              </BaseButton>
            </div>
          </div>
        </div>

        <!-- Min / Max / Avg Stats Row -->
        <div
          v-if="readings.length > 0"
          class="grid grid-cols-3 divide-x divide-border border-b border-border bg-canvas/60 text-xs"
        >
          <div class="px-5 py-2.5">
            <span class="text-subtle">Minimum</span>
            <span class="ml-2 font-semibold text-ink tabular-nums">
              {{ stats.min !== null ? `${formatNumber(stats.min, activeMetricMeta.decimals)} ${activeMetricMeta.unit}` : '—' }}
            </span>
          </div>
          <div class="px-5 py-2.5">
            <span class="text-subtle">Rata-rata</span>
            <span class="ml-2 font-semibold text-brand tabular-nums">
              {{ stats.avg !== null ? `${formatNumber(stats.avg, activeMetricMeta.decimals)} ${activeMetricMeta.unit}` : '—' }}
            </span>
          </div>
          <div class="px-5 py-2.5">
            <span class="text-subtle">Maksimum</span>
            <span class="ml-2 font-semibold text-ink tabular-nums">
              {{ stats.max !== null ? `${formatNumber(stats.max, activeMetricMeta.decimals)} ${activeMetricMeta.unit}` : '—' }}
            </span>
          </div>
        </div>

        <div class="p-5">
          <StateBanner v-if="historyError" tone="danger" :message="historyError.message" retryable @retry="loadHistory" class="mb-4" />

          <div v-if="historyLoading && readings.length === 0" class="flex h-[280px] items-center justify-center text-xs text-muted">
            Memuat riwayat sensor...
          </div>

          <EmptyState
            v-else-if="readings.length === 0"
            :icon="Radio"
            title="Belum ada riwayat pada rentang waktu ini"
            description="Coba pilih rentang waktu lebih panjang atau pastikan perangkat sensor kolam sedang aktif."
          >
            <template #action>
              <RouterLink v-if="farm.isOwner" to="/devices">
                <BaseButton size="sm" variant="secondary">Cek Status Perangkat</BaseButton>
              </RouterLink>
            </template>
          </EmptyState>

          <template v-else>
            <WaterQualityChart
              :readings="readings"
              :metric="selectedMetric"
              :timezone="farm.timezone"
              :thresholds="thresholds"
            />
            <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-subtle tabular-nums">
              <span>{{ stats.count }} pembacaan valid</span>
              <span>
                Data terakhir: {{ formatDateTime(readings[readings.length - 1]?.measured_at, farm.timezone) }}
              </span>
            </div>
          </template>
        </div>
      </section>
    </template>
  </div>
</template>
