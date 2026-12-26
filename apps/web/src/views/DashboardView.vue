<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  Waves,
  RefreshCw,
  Bell,
  Package,
  AlertTriangle,
  Wallet,
  RotateCw,
} from '@lucide/vue'
import { getSupabaseClient } from '@/services/supabase'
import { normalizeError } from '@/services/errors'
import { useFarmStore } from '@/stores/farm'
import { formatIDR, formatNumber, formatRelativeAge } from '@/composables/useFormatting'
import type { AlertRow, PondLatestRow, PondRow } from '@/types/database'
import type { AppError } from '@/types/domain'
import KpiCard from '@/components/ui/KpiCard.vue'
import StatusChip from '@/components/ui/StatusChip.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import BaseButton from '@/components/ui/BaseButton.vue'

const farm = useFarmStore()

const loading = ref(false)
const error = ref<AppError | null>(null)
const ponds = ref<PondRow[]>([])
const latestRows = ref<PondLatestRow[]>([])
const openAlerts = ref<AlertRow[]>([])
const activeCyclesCount = ref<number | null>(null)
const inventoryValue = ref<number | null>(null)
const lastLoadedAt = ref<string | null>(null)

const STALE_THRESHOLD_MS = 30_000
const OFFLINE_THRESHOLD_MS = 90_000

const latestByPond = computed(() => {
  const map = new Map<string, PondLatestRow>()
  for (const row of latestRows.value) {
    map.set(row.pond_id, row)
  }
  return map
})

const activePondCount = computed(
  () => ponds.value.filter((p) => p.status === 'active').length,
)

function readingTone(latest: PondLatestRow | undefined): {
  tone: 'ok' | 'warn' | 'danger' | 'stale' | 'neutral'
  label: string
} {
  if (!latest) return { tone: 'neutral', label: 'Belum ada data' }
  const ageMs = Date.now() - new Date(latest.measured_at).getTime()
  const statuses = [
    latest.parameter_status?.temperature,
    latest.parameter_status?.ph,
    latest.parameter_status?.tds,
  ]
  if (latest.flags?.simulated) return { tone: 'warn', label: 'Simulasi' }
  if (ageMs > OFFLINE_THRESHOLD_MS) return { tone: 'danger', label: 'Offline' }
  if (statuses.includes('error')) return { tone: 'danger', label: 'Error sensor' }
  if (statuses.includes('uncalibrated')) return { tone: 'warn', label: 'Belum kalibrasi' }
  if (ageMs > STALE_THRESHOLD_MS || statuses.includes('stale')) {
    return { tone: 'stale', label: 'Data basi' }
  }
  return { tone: 'ok', label: 'Valid' }
}

async function loadDashboard() {
  const farmId = farm.currentFarmId
  if (!farmId) return
  loading.value = true
  error.value = null
  try {
    const supabase = getSupabaseClient()

    const [pondsRes, latestRes, cyclesRes, alertsRes] = await Promise.all([
      supabase
        .from('ponds')
        .select('id, farm_id, code, name, shape, diameter_m, length_m, width_m, water_depth_m, status, created_at, created_by')
        .eq('farm_id', farmId)
        .neq('status', 'archived')
        .order('code', { ascending: true }),
      supabase
        .from('pond_latest')
        .select('*')
        .eq('farm_id', farmId),
      supabase
        .from('cultivation_cycles')
        .select('id', { count: 'exact', head: true })
        .eq('farm_id', farmId)
        .in('status', ['active', 'harvesting']),
      supabase
        .from('alerts')
        .select('*')
        .eq('farm_id', farmId)
        .eq('status', 'open')
        .order('last_at', { ascending: false })
        .limit(8),
    ])

    const firstError = pondsRes.error || latestRes.error || cyclesRes.error || alertsRes.error
    if (firstError) {
      error.value = normalizeError(firstError)
      return
    }

    ponds.value = (pondsRes.data ?? []) as PondRow[]
    latestRows.value = (latestRes.data ?? []) as PondLatestRow[]
    activeCyclesCount.value = cyclesRes.count ?? 0
    openAlerts.value = (alertsRes.data ?? []) as AlertRow[]

    // Owner-only financial inventory valuation (never queried for Operator role)
    if (farm.isOwner) {
      const balRes = await supabase
        .from('inventory_balances')
        .select('value')
        .eq('farm_id', farmId)

      if (!balRes.error && balRes.data) {
        inventoryValue.value = (balRes.data as Array<{ value: number }>).reduce(
          (sum, row) => sum + Number(row.value || 0),
          0,
        )
      } else {
        inventoryValue.value = null
      }
    } else {
      inventoryValue.value = null
    }

    lastLoadedAt.value = new Date().toISOString()
  } catch (err) {
    error.value = normalizeError(err)
  } finally {
    loading.value = false
  }
}

watch(() => farm.currentFarmId, loadDashboard)
onMounted(loadDashboard)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold tracking-tight text-ink">Dashboard</h1>
        <p class="mt-0.5 text-xs text-muted">
          Ringkasan operasional farm ·
          <span v-if="lastLoadedAt" class="tabular-nums">
            diperbarui {{ formatRelativeAge(lastLoadedAt) }}
          </span>
          <span v-else>memuat data…</span>
        </p>
      </div>
      <div class="flex items-center gap-2">
        <BaseButton size="sm" :loading="loading" @click="loadDashboard">
          <RotateCw :size="13" />
          <span>Muat ulang</span>
        </BaseButton>
      </div>
    </div>

    <StateBanner
      v-if="error"
      tone="danger"
      title="Gagal memuat ringkasan"
      :message="error.message"
      retryable
      @retry="loadDashboard"
    />

    <!-- KPI Strip -->
    <section class="grid grid-cols-2 gap-4 xl:grid-cols-4">
      <KpiCard
        label="Kolam Aktif / Total"
        :value="`${activePondCount} / ${ponds.length}`"
        hint="Tidak termasuk kolam arsip"
        :icon="Waves"
        :loading="loading"
      />
      <KpiCard
        label="Siklus Aktif"
        :value="activeCyclesCount === null ? '—' : formatNumber(activeCyclesCount, 0)"
        hint="Berjalan atau masa panen"
        :icon="RefreshCw"
        :loading="loading"
      />
      <KpiCard
        label="Peringatan Terbuka"
        :value="formatNumber(openAlerts.length, 0)"
        hint="Perlu ditinjau"
        :icon="Bell"
        :tone="openAlerts.length > 0 ? 'warn' : 'default'"
        :loading="loading"
      />
      <KpiCard
        v-if="farm.isOwner"
        label="Nilai Persediaan"
        :value="inventoryValue === null ? '—' : formatIDR(inventoryValue)"
        hint="Total saldo bahan di gudang"
        :icon="Wallet"
        :loading="loading"
      />
      <KpiCard
        v-else
        label="Akses Pengguna"
        value="Operator"
        hint="Tampilan operasional"
        :icon="Package"
      />
    </section>

    <div class="grid grid-cols-1 gap-4 xl:grid-cols-3">
      <!-- Live Pond Snapshot Table -->
      <section class="card-surface xl:col-span-2 overflow-hidden">
        <div class="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
          <div>
            <h2 class="text-sm font-semibold text-ink">Kualitas Air Terkini</h2>
            <p class="text-[11px] text-subtle">
              Pembacaan sensor terakhir setiap kolam
            </p>
          </div>
          <RouterLink to="/monitoring" class="text-xs font-medium text-accent hover:underline">
            Buka Monitoring
          </RouterLink>
        </div>

        <div v-if="loading && ponds.length === 0" class="p-4 text-xs text-muted">
          Memuat daftar kolam...
        </div>

        <div v-else-if="ponds.length === 0" class="p-4">
          <EmptyState
            title="Belum ada kolam terdaftar"
            description="Tambahkan kolam melalui menu Kolam untuk mulai memantau operasional."
          />
        </div>

        <div v-else class="overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Kolam</th>
                <th class="text-right">Suhu (°C)</th>
                <th class="text-right">pH</th>
                <th class="text-right">TDS (ppm)</th>
                <th>Status Sensor</th>
                <th>Diukur</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="pond in ponds" :key="pond.id">
                <td>
                  <RouterLink
                    :to="`/ponds/${pond.id}`"
                    class="font-medium text-navy hover:text-accent hover:underline"
                  >
                    {{ pond.code }}
                  </RouterLink>
                  <div class="text-[11px] text-muted">{{ pond.name }}</div>
                </td>
                <td class="text-right tabular-nums">
                  {{ latestByPond.get(pond.id)?.temperature ?? '—' }}
                </td>
                <td class="text-right tabular-nums">
                  {{ latestByPond.get(pond.id)?.ph ?? '—' }}
                </td>
                <td class="text-right tabular-nums">
                  {{ latestByPond.get(pond.id)?.tds ?? '—' }}
                </td>
                <td>
                  <StatusChip
                    :tone="readingTone(latestByPond.get(pond.id)).tone"
                    :label="readingTone(latestByPond.get(pond.id)).label"
                  />
                </td>
                <td class="text-xs text-muted tabular-nums whitespace-nowrap">
                  {{
                    latestByPond.get(pond.id)
                      ? formatRelativeAge(latestByPond.get(pond.id)?.measured_at)
                      : '—'
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Open Alerts -->
      <section class="card-surface overflow-hidden">
        <div class="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 class="text-sm font-semibold text-ink">Peringatan Terbaru</h2>
          <AlertTriangle :size="15" class="text-subtle" aria-hidden="true" />
        </div>

        <div v-if="openAlerts.length === 0" class="p-5">
          <p class="text-xs text-muted">Tidak ada peringatan aktif saat ini.</p>
        </div>

        <ul v-else class="divide-y divide-border">
          <li v-for="alert in openAlerts" :key="alert.id" class="px-4 py-3 text-xs">
            <div class="flex items-center justify-between gap-2">
              <StatusChip
                :tone="alert.severity === 'critical' || alert.severity === 'error' ? 'danger' : 'warn'"
                :label="alert.severity"
              />
              <span class="text-[11px] text-muted tabular-nums">
                {{ formatRelativeAge(alert.last_at) }}
              </span>
            </div>
            <p class="mt-1.5 font-medium text-ink">{{ alert.rule_key }}</p>
            <p v-if="alert.parameter" class="text-[11px] text-muted">
              Parameter: {{ alert.parameter }}
            </p>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
