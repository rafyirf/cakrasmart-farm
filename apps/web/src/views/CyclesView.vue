<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Plus, RotateCw, RefreshCw, Scale, Skull, ArrowRightLeft } from '@lucide/vue'
import { biomass as calcBiomass, fcr as calcFcr, sr as calcSr } from '@domain/formulas.mjs'
import {
  listCyclePondMetrics,
  listRecentFishEvents,
  loadCycleRefs,
  type CyclePondMetricRow,
  type CycleRefOption,
  type FishEventRow,
} from '@/services/cycles'
import { isRpcNotDeployedError } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import { useFarmStore } from '@/stores/farm'
import { useUiStore } from '@/stores/ui'
import { formatDateTime, formatNumber } from '@/composables/useFormatting'
import type { AppError } from '@/types/domain'
import KpiCard from '@/components/ui/KpiCard.vue'
import StatusChip from '@/components/ui/StatusChip.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import CycleCreateDrawer from '@/features/cycles/CycleCreateDrawer.vue'
import FishActionDrawer, { type FishActionMode } from '@/features/cycles/FishActionDrawer.vue'

const farm = useFarmStore()
const ui = useUiStore()

const loading = ref(false)
const rpcMissing = ref(false)
const error = ref<AppError | null>(null)
const rows = ref<CyclePondMetricRow[]>([])
const events = ref<FishEventRow[]>([])
const fishTypes = ref<CycleRefOption[]>([])
const ponds = ref<CycleRefOption[]>([])
const suppliers = ref<CycleRefOption[]>([])

const createOpen = ref(false)
const actionOpen = ref(false)
const actionMode = ref<FishActionMode>('stocking')
const actionTarget = ref<CyclePondMetricRow | null>(null)

const totalPopulation = computed(() => rows.value.reduce((s, r) => s + r.current_population, 0))
const totalFeedKg = computed(() => rows.value.reduce((s, r) => s + r.total_feed_kg, 0))

const totalBiomassKg = computed(() => {
  let sum = 0
  let hasAny = false
  for (const r of rows.value) {
    if (r.latest_abw_g && r.current_population > 0) {
      const b = calcBiomass(r.current_population, r.latest_abw_g)
      if (b !== null) {
        sum += b
        hasAny = true
      }
    }
  }
  return hasAny ? sum : null
})

function rowSr(r: CyclePondMetricRow): number | null {
  return calcSr({
    alive: r.current_population,
    harvested: r.harvest_count,
    externalOut: r.outbound_count,
    stocked: r.stocked_count,
    externalIn: r.inbound_count,
  })
}

function rowBiomass(r: CyclePondMetricRow): number | null {
  if (!r.latest_abw_g || r.current_population <= 0) return null
  return calcBiomass(r.current_population, r.latest_abw_g)
}

function rowFcr(r: CyclePondMetricRow): number | null {
  const end = rowBiomass(r)
  if (end === null || r.total_feed_kg <= 0) return null
  return calcFcr({ feed: r.total_feed_kg, start: r.start_biomass_kg, end })
}

function openAction(mode: FishActionMode, row: CyclePondMetricRow) {
  actionMode.value = mode
  actionTarget.value = row
  actionOpen.value = true
}

function eventLabel(kind: string): { label: string; tone: 'ok' | 'warn' | 'danger' | 'neutral' } {
  switch (kind) {
    case 'stocking':
      return { label: 'Tebar', tone: 'ok' }
    case 'transfer_in':
      return { label: 'Masuk sortir', tone: 'ok' }
    case 'transfer_out':
      return { label: 'Keluar sortir', tone: 'warn' }
    case 'mortality':
      return { label: 'Mati', tone: 'danger' }
    case 'harvest':
      return { label: 'Panen', tone: 'ok' }
    default:
      return { label: kind, tone: 'neutral' }
  }
}

async function loadAll() {
  const farmId = farm.currentFarmId
  if (!farmId) return
  loading.value = true
  error.value = null
  rpcMissing.value = false
  try {
    const [metricRes, eventRes, refs] = await Promise.all([
      listCyclePondMetrics(farmId),
      listRecentFishEvents(farmId),
      loadCycleRefs(farmId, farm.isOwner),
    ])
    rows.value = metricRes
    events.value = eventRes
    fishTypes.value = refs.fishTypes
    ponds.value = refs.ponds
    suppliers.value = refs.suppliers
  } catch (err) {
    if (isRpcNotDeployedError(err, 'list_cycle_pond_metrics')) {
      rpcMissing.value = true
    } else {
      error.value = normalizeError(err)
    }
  } finally {
    loading.value = false
  }
}

async function handleSaved(message: string) {
  ui.pushToast(message, 'ok')
  await loadAll()
}

watch(() => farm.currentFarmId, loadAll)
onMounted(loadAll)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold text-navy">Siklus Budidaya &amp; Populasi Ikan</h1>
        <p class="text-xs text-muted">
          Tebar bibit, sampling bobot (ABW), kematian, sortir/pindah kolam, SR, biomassa, dan FCR per kolam.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <BaseButton size="sm" :loading="loading" @click="loadAll">
          <RotateCw :size="13" />
          <span>Muat Ulang</span>
        </BaseButton>
        <BaseButton v-if="farm.isOwner" size="sm" variant="primary" @click="createOpen = true">
          <Plus :size="14" />
          <span>Buat Siklus Baru</span>
        </BaseButton>
      </div>
    </div>

    <StateBanner
      v-if="rpcMissing"
      tone="warn"
      title="Fitur siklus belum aktif di database"
      message="Jalankan file supabase/proposed_migrations/202612260004_cycles_rpcs.sql di SQL Editor Supabase sekali saja."
    />

    <StateBanner v-if="error" tone="danger" :message="error.message" retryable @retry="loadAll" />

    <section class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard label="Kolam Siklus Aktif" :value="formatNumber(rows.length, 0)" :icon="RefreshCw" :loading="loading" />
      <KpiCard label="Populasi Hidup (est.)" :value="`${formatNumber(totalPopulation, 0)} ekor`" hint="Dari buku besar fish_events" :loading="loading" />
      <KpiCard label="Biomassa (est.)" :value="totalBiomassKg !== null ? `${formatNumber(totalBiomassKg, 1)} kg` : '—'" hint="Membutuhkan sampling bobot" :loading="loading" />
      <KpiCard label="Total Pakan Terpakai" :value="`${formatNumber(totalFeedKg, 2)} kg`" hint="Dari log pakan posted" :loading="loading" />
    </section>

    <div v-if="loading && rows.length === 0" class="rounded-md border border-border bg-surface p-6 text-xs text-muted">
      Memuat siklus budidaya...
    </div>

    <EmptyState
      v-else-if="rows.length === 0"
      :icon="RefreshCw"
      title="Belum ada siklus aktif"
      description="Klik 'Buat Siklus Baru' untuk menghubungkan kolam dengan jenis ikan (mis. Lele), lalu catat tebar bibit dan pakan harian."
    >
      <template #action>
        <BaseButton v-if="farm.isOwner" size="sm" variant="primary" @click="createOpen = true">
          <Plus :size="14" />
          <span>Buat Siklus Baru</span>
        </BaseButton>
      </template>
    </EmptyState>

    <div v-else class="rounded-md border border-border bg-surface overflow-hidden">
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Siklus / Kolam</th>
              <th class="text-right">Populasi</th>
              <th class="text-right">SR (%)</th>
              <th class="text-right">ABW (g)</th>
              <th class="text-right">Biomassa</th>
              <th class="text-right">Pakan</th>
              <th class="text-right">FCR (est.)</th>
              <th class="text-right">Aksi Cepat</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in rows" :key="r.cycle_pond_id">
              <td>
                <div class="font-semibold text-navy">{{ r.pond_code }} — {{ r.pond_name }}</div>
                <div class="text-[11px] text-muted">{{ r.cycle_code }} · {{ r.fish_species }}</div>
              </td>
              <td class="text-right tabular-nums">
                <div class="font-medium text-ink">{{ formatNumber(r.current_population, 0) }}</div>
                <div class="text-[10px] text-muted">tebar {{ formatNumber(r.stocked_count, 0) }}</div>
              </td>
              <td class="text-right tabular-nums">
                {{ rowSr(r) !== null ? `${formatNumber(rowSr(r), 1)}%` : '—' }}
              </td>
              <td class="text-right tabular-nums">
                {{ r.latest_abw_g !== null ? `${formatNumber(r.latest_abw_g, 1)} g` : '—' }}
              </td>
              <td class="text-right tabular-nums">
                {{ rowBiomass(r) !== null ? `${formatNumber(rowBiomass(r), 1)} kg` : '—' }}
              </td>
              <td class="text-right tabular-nums">
                {{ formatNumber(r.total_feed_kg, 2) }} kg
              </td>
              <td class="text-right tabular-nums font-medium">
                {{ rowFcr(r) !== null ? formatNumber(rowFcr(r), 2) : '—' }}
              </td>
              <td class="text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                  <BaseButton v-if="farm.isOwner" size="sm" variant="secondary" @click="openAction('stocking', r)">
                    Tebar
                  </BaseButton>
                  <BaseButton size="sm" variant="ghost" title="Sampling bobot" @click="openAction('sampling', r)">
                    <Scale :size="13" />
                  </BaseButton>
                  <BaseButton size="sm" variant="ghost" title="Catat kematian" @click="openAction('mortality', r)">
                    <Skull :size="13" />
                  </BaseButton>
                  <BaseButton v-if="farm.isOwner" size="sm" variant="ghost" title="Sortir / pindah kolam" @click="openAction('transfer', r)">
                    <ArrowRightLeft :size="13" />
                  </BaseButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Recent fish events -->
    <section v-if="events.length > 0" class="rounded-md border border-border bg-surface overflow-hidden">
      <div class="border-b border-border px-4 py-2.5 text-xs font-semibold text-ink">
        Riwayat Perubahan Populasi Terbaru
      </div>
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Jenis</th>
              <th class="text-right">Perubahan (ekor)</th>
              <th class="text-right">Biomassa (kg)</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="e in events" :key="e.id">
              <td class="tabular-nums text-muted whitespace-nowrap">{{ formatDateTime(e.event_at, farm.timezone) }}</td>
              <td><StatusChip :tone="eventLabel(e.kind).tone" :label="eventLabel(e.kind).label" :show-icon="false" /></td>
              <td class="text-right tabular-nums font-medium" :class="e.signed_count > 0 ? 'text-ok' : 'text-danger'">
                {{ e.signed_count > 0 ? '+' : '' }}{{ formatNumber(e.signed_count, 0) }}
              </td>
              <td class="text-right tabular-nums text-muted">
                {{ e.biomass_kg !== null ? formatNumber(e.biomass_kg, 2) : '—' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <CycleCreateDrawer
      v-if="farm.isOwner && farm.currentFarmId"
      :open="createOpen"
      :farm-id="farm.currentFarmId"
      :fish-types="fishTypes"
      :ponds="ponds"
      @close="createOpen = false"
      @created="handleSaved"
      @refs-changed="loadAll"
    />

    <FishActionDrawer
      v-if="farm.currentFarmId"
      :open="actionOpen"
      :farm-id="farm.currentFarmId"
      :mode="actionMode"
      :target="actionTarget"
      :all-targets="rows"
      :suppliers="suppliers"
      @close="actionOpen = false"
      @saved="handleSaved"
    />
  </div>
</template>
