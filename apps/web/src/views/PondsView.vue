<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { Download, Search, RotateCw, Plus, Pencil } from '@lucide/vue'
import { computePondVolumeLiters, listPonds } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import { useFarmStore } from '@/stores/farm'
import { useUiStore } from '@/stores/ui'
import { downloadCsv, formatLiters, formatNumber } from '@/composables/useFormatting'
import type { PondRow, PondStatus } from '@/types/database'
import type { AppError } from '@/types/domain'
import StatusChip from '@/components/ui/StatusChip.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import PondFormDrawer from '@/features/ponds/PondFormDrawer.vue'

const farm = useFarmStore()
const ui = useUiStore()
const loading = ref(false)
const error = ref<AppError | null>(null)
const ponds = ref<PondRow[]>([])
const query = ref('')
const statusFilter = ref<'all' | PondStatus>('all')
const drawerOpen = ref(false)
const editingPond = ref<PondRow | null>(null)

function dimensionLabel(pond: PondRow): string {
  if (pond.shape === 'round') {
    return `Ø ${formatNumber(pond.diameter_m, 2)} m × ${formatNumber(pond.water_depth_m, 2)} m`
  }
  return `${formatNumber(pond.length_m, 2)} × ${formatNumber(pond.width_m, 2)} × ${formatNumber(pond.water_depth_m, 2)} m`
}

function statusMeta(status: PondStatus): { tone: 'ok' | 'warn' | 'neutral' | 'stale'; label: string } {
  switch (status) {
    case 'active':
      return { tone: 'ok', label: 'Aktif' }
    case 'maintenance':
      return { tone: 'warn', label: 'Perawatan' }
    case 'archived':
      return { tone: 'stale', label: 'Arsip' }
    default:
      return { tone: 'neutral', label: 'Kosong' }
  }
}

const filteredPonds = computed(() => {
  const q = query.value.trim().toLowerCase()
  return ponds.value.filter((pond) => {
    if (statusFilter.value !== 'all' && pond.status !== statusFilter.value) return false
    if (!q) return true
    return pond.code.toLowerCase().includes(q) || pond.name.toLowerCase().includes(q)
  })
})

function openCreate() {
  editingPond.value = null
  drawerOpen.value = true
}

function openEdit(pond: PondRow) {
  editingPond.value = pond
  drawerOpen.value = true
}

async function handleSaved(result: { id: string; action: string }) {
  ui.pushToast(result.action === 'created' ? 'Kolam berhasil ditambahkan.' : 'Perubahan kolam disimpan.', 'ok')
  await loadPonds()
}

async function loadPonds() {
  const farmId = farm.currentFarmId
  if (!farmId) return
  loading.value = true
  error.value = null
  try {
    ponds.value = await listPonds(farmId)
  } catch (err) {
    error.value = normalizeError(err)
  } finally {
    loading.value = false
  }
}

function exportCsv() {
  downloadCsv(
    `kolam-${new Date().toISOString().slice(0, 10)}.csv`,
    ['kode', 'nama', 'bentuk', 'diameter_m', 'panjang_m', 'lebar_m', 'kedalaman_m', 'volume_l', 'status'],
    filteredPonds.value.map((p) => [
      p.code,
      p.name,
      p.shape,
      p.diameter_m ?? '',
      p.length_m ?? '',
      p.width_m ?? '',
      p.water_depth_m,
      computePondVolumeLiters(p)?.toFixed(2) ?? '',
      p.status,
    ]),
  )
}

watch(() => farm.currentFarmId, loadPonds)
onMounted(loadPonds)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold text-navy">Daftar Kolam</h1>
        <p class="text-xs text-muted">
          Volume dihitung dari dimensi dan tinggi air aktual menggunakan rumus domain.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <BaseButton size="sm" :loading="loading" @click="loadPonds">
          <RotateCw :size="13" />
          <span>Muat Ulang</span>
        </BaseButton>
        <BaseButton size="sm" :disabled="filteredPonds.length === 0" @click="exportCsv">
          <Download :size="13" />
          <span>Ekspor CSV</span>
        </BaseButton>
        <BaseButton v-if="farm.isOwner" size="sm" variant="primary" @click="openCreate">
          <Plus :size="14" />
          <span>Tambah Kolam</span>
        </BaseButton>
      </div>
    </div>

    <StateBanner v-if="error" tone="danger" :message="error.message" retryable @retry="loadPonds" />

    <div class="flex flex-wrap items-center gap-2">
      <div class="relative flex-1 min-w-[200px] max-w-sm">
        <Search :size="14" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle" />
        <input
          v-model="query"
          type="search"
          placeholder="Cari kode atau nama kolam..."
          class="h-8 w-full rounded-sm border border-border bg-surface pl-8 pr-3 text-xs text-ink placeholder:text-subtle"
        />
      </div>
      <select
        v-model="statusFilter"
        aria-label="Filter status kolam"
        class="h-8 rounded-sm border border-border bg-surface px-2.5 text-xs text-ink"
      >
        <option value="all">Semua status</option>
        <option value="active">Aktif</option>
        <option value="empty">Kosong</option>
        <option value="maintenance">Perawatan</option>
        <option value="archived">Arsip</option>
      </select>
      <span class="text-xs text-muted tabular-nums">
        {{ filteredPonds.length }} kolam
      </span>
    </div>

    <div v-if="loading && ponds.length === 0" class="rounded-md border border-border bg-surface p-6 text-xs text-muted">
      Memuat daftar kolam...
    </div>

    <EmptyState
      v-else-if="filteredPonds.length === 0"
      title="Tidak ada kolam yang sesuai"
      description="Ubah kata kunci pencarian atau tambahkan kolam baru (memerlukan RPC upsert_pond di Supabase)."
    />

    <div v-else class="rounded-md border border-border bg-surface overflow-hidden">
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Nama Kolam</th>
              <th>Bentuk</th>
              <th>Dimensi</th>
              <th class="text-right">Volume</th>
              <th>Status</th>
              <th v-if="farm.isOwner" class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="pond in filteredPonds" :key="pond.id">
              <td>
                <RouterLink
                  :to="`/ponds/${pond.id}`"
                  class="font-semibold text-navy hover:text-accent hover:underline"
                >
                  {{ pond.code }}
                </RouterLink>
              </td>
              <td class="text-ink">{{ pond.name }}</td>
              <td class="text-muted">{{ pond.shape === 'round' ? 'Bulat' : 'Persegi' }}</td>
              <td class="tabular-nums text-muted whitespace-nowrap">{{ dimensionLabel(pond) }}</td>
              <td class="text-right tabular-nums font-medium text-ink whitespace-nowrap">
                {{ formatLiters(computePondVolumeLiters(pond)) }}
              </td>
              <td>
                <StatusChip
                  :tone="statusMeta(pond.status).tone"
                  :label="statusMeta(pond.status).label"
                />
              </td>
              <td v-if="farm.isOwner" class="text-right">
                <BaseButton size="sm" variant="ghost" @click="openEdit(pond)">
                  <Pencil :size="13" />
                  <span>Ubah</span>
                </BaseButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <PondFormDrawer
      v-if="farm.isOwner && farm.currentFarmId"
      :open="drawerOpen"
      :farm-id="farm.currentFarmId"
      :pond="editingPond"
      @close="drawerOpen = false"
      @saved="handleSaved"
    />
  </div>
</template>
