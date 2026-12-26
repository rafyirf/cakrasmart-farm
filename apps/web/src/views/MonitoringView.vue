<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { RotateCw, Radio, Activity } from '@lucide/vue'
import type { RealtimeChannel } from '@supabase/supabase-js'
import {
  evaluateConnectionState,
  evaluateParameter,
  fetchMonitoringSnapshot,
  fetchPondHistory,
  RANGE_OPTIONS,
  subscribePondLatest,
  type HistoryRangeKey,
  type SensorReadingRow,
  type WaterQualityLevel,
} from '@/services/monitoring'
import { normalizeError } from '@/services/errors'
import { useFarmStore } from '@/stores/farm'
import { formatDateTime, formatNumber, formatRelativeAge } from '@/composables/useFormatting'
import type { PondLatestRow, PondRow, SensorKind } from '@/types/database'
import type { AppError } from '@/types/domain'
import StatusChip from '@/components/ui/StatusChip.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import WaterQualityChart from '@/features/monitoring/WaterQualityChart.vue'

const farm = useFarmStore()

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

let channel: RealtimeChannel | null = null
let tickTimer: number | null = null
let pollTimer: number | null = null

const metricTabs: Array<{ key: SensorKind; label: string; unit: string }> = [
  { key: 'temperature', label: 'Suhu Air', unit: '°C' },
  { key: 'ph', label: 'pH', unit: 'pH' },
  { key: 'tds', label: 'TDS', unit: 'ppm' },
]

const selectedPond = computed(() => ponds.value.find((p) => p.id === selectedPondId.value) ?? null)

const connectionMeta = (pondId: string): {
  tone: 'ok' | 'warn' | 'danger' | 'stale' | 'neutral'
  label: string
} => {
  const state = evaluateConnectionState(latestMap.value.get(pondId), nowMs.value)
  switch (state) {
    case 'live':
      return { tone: 'ok', label: 'Online' }
    case 'stale':
      return { tone: 'stale', label: 'Data basi' }
    case 'offline':
      return { tone: 'danger', label: 'Offline' }
    case 'simulated':
      return { tone: 'warn', label: 'Simulasi' }
    default:
      return { tone: 'neutral', label: 'Menunggu data' }
  }
}

const waterTone = (level: WaterQualityLevel): { tone: 'ok' | 'warn' | 'danger' | 'neutral'; label: string } => {
  switch (level) {
    case 'normal':
      return { tone: 'ok', label: 'Normal' }
    case 'warning':
      return { tone: 'warn', label: 'Waspada' }
    case 'critical':
      return { tone: 'danger', label: 'Kritis' }
    default:
      return { tone: 'neutral', label: 'Unknown' }
  }
}

const realtimeBadge = computed<{ tone: 'ok' | 'warn' | 'stale'; label: string }>(() => {
  if (realtimeStatus.value === 'SUBSCRIBED') return { tone: 'ok', label: 'Realtime aktif' }
  if (realtimeStatus.value === 'CHANNEL_ERROR' || realtimeStatus.value === 'TIMED_OUT') {
    return { tone: 'warn', label: 'Fallback polling 15s' }
  }
  return { tone: 'stale', label: 'Menghubungkan…' }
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

    if (ponds.value.length > 0 && !ponds.value.some((p) => p.id === selectedPondId.value)) {
      selectedPondId.value = ponds.value[0]!.id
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
    void loadSnapshot().then(loadHistory)
    setupRealtime()
  },
)

watch([selectedPondId, selectedRange], () => {
  void loadHistory()
})

onMounted(() => {
  void loadSnapshot().then(loadHistory)
  setupRealtime()

  tickTimer = window.setInterval(() => {
    nowMs.value = Date.now()
  }, 5_000)

  // Polling fallback whenever Realtime channel is degraded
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
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div class="flex items-center gap-2">
          <h1 class="text-lg font-semibold text-navy">Live Monitoring Kualitas Air</h1>
          <StatusChip :tone="realtimeBadge.tone" :label="realtimeBadge.label" />
        </div>
        <p class="text-xs text-muted">
          Data aktual dari <code>pond_latest</code> &amp; <code>sensor_readings</code>. Error sensor dipisahkan dari status kualitas air.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <BaseButton size="sm" :loading="loading || historyLoading" @click="refreshAll">
          <RotateCw :size="13" />
          <span>Muat Ulang</span>
        </BaseButton>
      </div>
    </div>

    <StateBanner v-if="error" tone="danger" :message="error.message" retryable @retry="refreshAll" />

    <div v-if="loading && ponds.length === 0" class="rounded-md border border-border bg-surface p-6 text-xs text-muted">
      Memuat status kolam &amp; sensor...
    </div>

    <EmptyState
      v-else-if="ponds.length === 0"
      :icon="Activity"
      title="Belum ada kolam terdaftar"
      description="Tambahkan kolam di menu Kolam terlebih dahulu agar pembacaan sensor dapat dipantau."
    />

    <template v-else>
      <!-- Independent Per-Pond Cards -->
      <section class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        <button
          v-for="pond in ponds"
          :key="pond.id"
          type="button"
          class="text-left rounded-md border bg-surface p-4 transition-colors cursor-pointer"
          :class="
            selectedPondId === pond.id
              ? 'border-accent ring-1 ring-accent/20'
              : 'border-border hover:border-border-strong'
          "
          @click="selectedPondId = pond.id"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="text-sm font-semibold text-navy">{{ pond.code }}</span>
                <span class="truncate text-xs text-muted">{{ pond.name }}</span>
              </div>
              <p class="mt-0.5 text-[11px] text-muted tabular-nums">
                <template v-if="latestMap.get(pond.id)">
                  Diukur {{ formatRelativeAge(latestMap.get(pond.id)?.measured_at, nowMs) }}
                </template>
                <template v-else>Belum ada telemetri masuk</template>
              </p>
            </div>
            <StatusChip
              :tone="connectionMeta(pond.id).tone"
              :label="connectionMeta(pond.id).label"
            />
          </div>

          <div class="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3">
            <div
              v-for="metric in metricTabs"
              :key="metric.key"
              class="min-w-0"
            >
              <div class="text-[10px] uppercase tracking-wide text-subtle">{{ metric.label }}</div>
              <div class="mt-0.5 text-base font-semibold text-ink tabular-nums">
                {{
                  evaluateParameter(metric.key, latestMap.get(pond.id), nowMs).value !== null
                    ? formatNumber(
                        evaluateParameter(metric.key, latestMap.get(pond.id), nowMs).value,
                        metric.key === 'tds' ? 0 : 2,
                      )
                    : '—'
                }}
                <span class="text-[10px] font-normal text-muted">{{ metric.unit }}</span>
              </div>
              <div class="mt-1">
                <StatusChip
                  :tone="
                    evaluateParameter(metric.key, latestMap.get(pond.id), nowMs).sensorStatus === 'error'
                      ? 'danger'
                      : evaluateParameter(metric.key, latestMap.get(pond.id), nowMs).sensorStatus === 'uncalibrated'
                        ? 'warn'
                        : evaluateParameter(metric.key, latestMap.get(pond.id), nowMs).sensorStatus === 'stale'
                          ? 'stale'
                          : evaluateParameter(metric.key, latestMap.get(pond.id), nowMs).sensorStatus === 'missing'
                            ? 'neutral'
                            : waterTone(evaluateParameter(metric.key, latestMap.get(pond.id), nowMs).waterStatus).tone
                  "
                  :label="
                    evaluateParameter(metric.key, latestMap.get(pond.id), nowMs).sensorStatus === 'error'
                      ? 'Error sensor'
                      : evaluateParameter(metric.key, latestMap.get(pond.id), nowMs).sensorStatus === 'uncalibrated'
                        ? 'Kalibrasi'
                        : evaluateParameter(metric.key, latestMap.get(pond.id), nowMs).sensorStatus === 'stale'
                          ? 'Basi'
                          : evaluateParameter(metric.key, latestMap.get(pond.id), nowMs).sensorStatus === 'missing'
                            ? 'Kosong'
                            : waterTone(evaluateParameter(metric.key, latestMap.get(pond.id), nowMs).waterStatus).label
                  "
                  :show-icon="false"
                />
              </div>
            </div>
          </div>
        </button>
      </section>

      <!-- Historical Chart Panel -->
      <section class="rounded-md border border-border bg-surface">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h2 class="text-sm font-semibold text-ink">
              Grafik Historis
              <span v-if="selectedPond" class="text-navy">· {{ selectedPond.code }} ({{ selectedPond.name }})</span>
            </h2>
            <p class="text-[11px] text-muted">
              Bucket 5 menit dari <code>sensor_readings</code> · celah data (null/error) tidak diinterpolasi.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <div class="inline-flex rounded-sm border border-border bg-canvas p-0.5">
              <button
                v-for="tab in metricTabs"
                :key="tab.key"
                type="button"
                class="rounded-sm px-2.5 py-1 text-xs font-medium cursor-pointer"
                :class="
                  selectedMetric === tab.key
                    ? 'bg-surface text-navy border border-border'
                    : 'text-muted hover:text-ink border border-transparent'
                "
                @click="selectedMetric = tab.key"
              >
                {{ tab.label }}
              </button>
            </div>

            <div class="inline-flex rounded-sm border border-border bg-canvas p-0.5">
              <button
                v-for="r in RANGE_OPTIONS"
                :key="r.key"
                type="button"
                class="rounded-sm px-2 py-1 text-xs font-medium cursor-pointer"
                :class="
                  selectedRange === r.key
                    ? 'bg-surface text-navy border border-border'
                    : 'text-muted hover:text-ink border border-transparent'
                "
                @click="selectedRange = r.key"
              >
                {{ r.label }}
              </button>
            </div>
          </div>
        </div>

        <div class="p-4">
          <StateBanner v-if="historyError" tone="danger" :message="historyError.message" retryable @retry="loadHistory" class="mb-3" />

          <div v-if="historyLoading && readings.length === 0" class="flex h-[280px] items-center justify-center text-xs text-muted">
            Memuat histori sensor...
          </div>

          <EmptyState
            v-else-if="readings.length === 0"
            :icon="Radio"
            title="Belum ada histori pembacaan pada rentang ini"
            description="Setelah perangkat ESP32 mengirim telemetry valid ke endpoint iot-telemetry, grafik suhu, pH, dan TDS akan otomatis muncul di sini."
          >
            <template #action>
              <RouterLink v-if="farm.isOwner" to="/devices">
                <BaseButton size="sm" variant="secondary">Cek Status Perangkat IoT</BaseButton>
              </RouterLink>
            </template>
          </EmptyState>

          <template v-else>
            <WaterQualityChart
              :readings="readings"
              :metric="selectedMetric"
              :timezone="farm.timezone"
            />
            <div class="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted tabular-nums">
              <span>{{ readings.length }} titik data (bucket 5 menit)</span>
              <span>
                Terakhir: {{ formatDateTime(readings[readings.length - 1]?.measured_at, farm.timezone) }}
              </span>
            </div>
          </template>
        </div>
      </section>

      <StateBanner
        tone="info"
        title="Catatan threshold & baseline"
        message="Batas suhu (26–30 °C) dan pH (6,5–8,0) adalah konfigurasi operasional awal (bukan diagnosis kesehatan ikan). Status TDS ditampilkan Unknown sampai baseline per kolam ditetapkan dan disetujui owner."
      />
    </template>
  </div>
</template>
