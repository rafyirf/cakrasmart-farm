<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { Download, Search, RotateCw, Plus, Pencil } from '@lucide/vue'
import { listMasterSection } from '@/services/master'
import { normalizeError } from '@/services/errors'
import { useFarmStore } from '@/stores/farm'
import { useUiStore } from '@/stores/ui'
import { downloadCsv, formatIDR, formatNumber } from '@/composables/useFormatting'
import type { AppError, MasterSectionMeta, MasterTypeSlug } from '@/types/domain'
import StatusChip from '@/components/ui/StatusChip.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import MasterFormDrawer from '@/features/master/MasterFormDrawer.vue'

const route = useRoute()
const farm = useFarmStore()
const ui = useUiStore()

const sections: MasterSectionMeta[] = [
  { slug: 'ikan', label: 'Jenis Ikan', description: 'Spesies, ukuran, dan bobot awal referensi.', ownerOnly: false },
  { slug: 'satuan', label: 'Satuan', description: 'Unit dasar dan faktor konversi per dimensi.', ownerOnly: false },
  { slug: 'pakan', label: 'Katalog Pakan', description: 'Operator hanya melihat data non-harga melalui RPC list_feed_catalog.', ownerOnly: false },
  { slug: 'lokasi', label: 'Lokasi Gudang', description: 'Gudang dan titik penyimpanan stok.', ownerOnly: false },
  { slug: 'standar', label: 'Standar Budidaya', description: 'Target FCR, SR, dan feeding rate berversi.', ownerOnly: false },
  { slug: 'item', label: 'Semua Item (Owner)', description: 'Pakan, bibit, treatment, dan supply dengan harga referensi.', ownerOnly: true },
  { slug: 'supplier', label: 'Supplier', description: 'Pemasok pakan, bibit, dan bahan.', ownerOnly: true },
  { slug: 'pelanggan', label: 'Pelanggan', description: 'Pembeli hasil panen.', ownerOnly: true },
  { slug: 'akun', label: 'Akun (COA)', description: 'Bagan akun akuntansi double-entry.', ownerOnly: true },
  { slug: 'kategori', label: 'Kategori', description: 'Kategori pendapatan dan beban serta akun default.', ownerOnly: true },
]

const visibleSections = computed(() =>
  sections.filter((s) => !s.ownerOnly || farm.isOwner),
)

const currentSlug = computed<MasterTypeSlug>(() => {
  const raw = String(route.params.type ?? 'ikan') as MasterTypeSlug
  const found = sections.find((s) => s.slug === raw)
  if (!found) return 'ikan'
  if (found.ownerOnly && !farm.isOwner) return 'ikan'
  return found.slug
})

const currentMeta = computed(
  () => sections.find((s) => s.slug === currentSlug.value) ?? sections[0]!,
)

const loading = ref(false)
const error = ref<AppError | null>(null)
const query = ref('')
const showInactive = ref(false)
const drawerOpen = ref(false)
const editingRecord = ref<Record<string, unknown> | null>(null)

function openCreate() {
  editingRecord.value = null
  drawerOpen.value = true
}

function openEdit(row: Record<string, unknown>) {
  editingRecord.value = row
  drawerOpen.value = true
}

async function handleSaved(result: { id: string; action: string }) {
  ui.pushToast(
    result.action === 'created'
      ? `Data ${currentMeta.value.label} berhasil ditambahkan.`
      : `Data ${currentMeta.value.label} berhasil diperbarui.`,
    'ok',
  )
  await loadSection()
}

const rows = ref<Array<Record<string, unknown>>>([])

const headers = computed<Array<{ key: string; label: string; align?: 'right' }>>(() => {
  switch (currentSlug.value) {
    case 'ikan':
      return [
        { key: 'code', label: 'Kode' },
        { key: 'species', label: 'Spesies' },
        { key: 'size_label', label: 'Ukuran' },
        { key: 'default_weight_g', label: 'Bobot Awal (g)', align: 'right' },
        { key: 'active', label: 'Status' },
      ]
    case 'satuan':
      return [
        { key: 'code', label: 'Kode' },
        { key: 'dimension', label: 'Dimensi' },
        { key: 'base_factor', label: 'Faktor Dasar', align: 'right' },
        { key: 'active', label: 'Status' },
      ]
    case 'pakan':
      if (farm.isOwner) {
        return [
          { key: 'sku', label: 'SKU' },
          { key: 'name', label: 'Nama Pakan' },
          { key: 'protein_pct', label: 'Protein (%)', align: 'right' },
          { key: 'pack_factor', label: 'Isi Kemasan', align: 'right' },
          { key: 'reference_price', label: 'Harga Referensi', align: 'right' },
          { key: 'active', label: 'Status' },
        ]
      }
      return [
        { key: 'sku', label: 'SKU' },
        { key: 'name', label: 'Nama Pakan' },
        { key: 'unit_code', label: 'Satuan' },
        { key: 'pack_factor', label: 'Isi Kemasan', align: 'right' },
      ]
    case 'item':
      return [
        { key: 'sku', label: 'SKU' },
        { key: 'kind', label: 'Jenis' },
        { key: 'name', label: 'Nama Item' },
        { key: 'pack_factor', label: 'Isi Kemasan', align: 'right' },
        { key: 'reference_price', label: 'Harga Referensi', align: 'right' },
        { key: 'active', label: 'Status' },
      ]
    case 'lokasi':
      return [
        { key: 'code', label: 'Kode' },
        { key: 'name', label: 'Nama Lokasi' },
        { key: 'active', label: 'Status' },
      ]
    case 'supplier':
    case 'pelanggan':
      return [
        { key: 'code', label: 'Kode' },
        { key: 'name', label: 'Nama' },
        { key: 'contact', label: 'Kontak' },
        { key: 'address', label: 'Alamat' },
        { key: 'active', label: 'Status' },
      ]
    case 'akun':
      return [
        { key: 'code', label: 'Kode COA' },
        { key: 'name', label: 'Nama Akun' },
        { key: 'kind', label: 'Jenis' },
        { key: 'active', label: 'Status' },
      ]
    case 'kategori':
      return [
        { key: 'code', label: 'Kode' },
        { key: 'name', label: 'Nama Kategori' },
        { key: 'kind', label: 'Jenis' },
        { key: 'active', label: 'Status' },
      ]
    case 'standar':
      return [
        { key: 'phase', label: 'Fase' },
        { key: 'version', label: 'Versi', align: 'right' },
        { key: 'feeding_rate', label: 'FR (%)', align: 'right' },
        { key: 'target_fcr', label: 'Target FCR', align: 'right' },
        { key: 'target_sr', label: 'Target SR (%)', align: 'right' },
        { key: 'effective_from', label: 'Berlaku' },
      ]
    default:
      return []
  }
})

const filteredRows = computed(() => {
  const q = query.value.trim().toLowerCase()
  return rows.value.filter((row) => {
    if (!showInactive.value && 'active' in row && row.active === false) {
      return false
    }
    if (!q) return true
    return Object.values(row).some((val) =>
      val !== null && val !== undefined && String(val).toLowerCase().includes(q),
    )
  })
})

function formatCell(key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (key === 'reference_price') return formatIDR(Number(value))
  if (key === 'default_weight_g' || key === 'base_factor' || key === 'pack_factor' || key === 'protein_pct' || key === 'feeding_rate' || key === 'target_fcr' || key === 'target_sr') {
    return formatNumber(Number(value), 2)
  }
  return String(value)
}

async function loadSection() {
  const farmId = farm.currentFarmId
  if (!farmId) return
  loading.value = true
  error.value = null
  rows.value = []

  try {
    rows.value = await listMasterSection(farmId, currentSlug.value, farm.isOwner)
  } catch (err) {
    error.value = normalizeError(err)
  } finally {
    loading.value = false
  }
}

function exportCsv() {
  const cols = headers.value
  downloadCsv(
    `master-${currentSlug.value}-${new Date().toISOString().slice(0, 10)}.csv`,
    cols.map((c) => c.key),
    filteredRows.value.map((r) => cols.map((c) => r[c.key] ?? '')),
  )
  ui.pushToast(`File CSV master ${currentMeta.value.label} berhasil diunduh.`, 'ok')
}

watch([() => farm.currentFarmId, currentSlug], loadSection, { immediate: true })
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold text-navy">Master Data</h1>
        <p class="text-xs text-muted">{{ currentMeta.description }}</p>
      </div>
      <div class="flex items-center gap-2">
        <BaseButton size="sm" :loading="loading" @click="loadSection">
          <RotateCw :size="13" />
          <span>Muat Ulang</span>
        </BaseButton>
        <BaseButton size="sm" :disabled="filteredRows.length === 0" @click="exportCsv">
          <Download :size="13" />
          <span>Ekspor CSV</span>
        </BaseButton>
        <BaseButton v-if="farm.isOwner" size="sm" variant="primary" @click="openCreate">
          <Plus :size="14" />
          <span>Tambah Data</span>
        </BaseButton>
      </div>
    </div>

    <!-- Horizontal tabs -->
    <div class="overflow-x-auto border-b border-border">
      <nav class="flex gap-1 min-w-max" aria-label="Kategori master data">
        <RouterLink
          v-for="section in visibleSections"
          :key="section.slug"
          :to="`/master/${section.slug}`"
          class="border-b-2 px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap"
          :class="
            currentSlug === section.slug
              ? 'border-accent text-navy'
              : 'border-transparent text-muted hover:text-ink'
          "
        >
          {{ section.label }}
        </RouterLink>
      </nav>
    </div>

    <StateBanner v-if="error" tone="danger" :message="error.message" retryable @retry="loadSection" />

    <div class="flex flex-wrap items-center gap-2">
      <div class="relative flex-1 min-w-[200px] max-w-sm">
        <Search :size="14" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle" />
        <input
          v-model="query"
          type="search"
          placeholder="Cari kode, SKU, atau nama..."
          class="h-8 w-full rounded-sm border border-border bg-surface pl-8 pr-3 text-xs text-ink placeholder:text-subtle"
        />
      </div>
      <label class="inline-flex items-center gap-1.5 text-xs text-muted cursor-pointer">
        <input v-model="showInactive" type="checkbox" class="rounded-sm border-border" />
        <span>Tampilkan nonaktif</span>
      </label>
      <span class="text-xs text-muted tabular-nums">{{ filteredRows.length }} baris</span>
    </div>

    <div v-if="loading && rows.length === 0" class="rounded-md border border-border bg-surface p-6 text-xs text-muted">
      Memuat data {{ currentMeta.label }}...
    </div>

    <EmptyState
      v-else-if="filteredRows.length === 0"
      :title="`Belum ada data ${currentMeta.label}`"
      description="Tambahkan data referensi melalui RPC owner setelah migrasi inkremental ditinjau dan diterapkan di Supabase."
    />

    <div v-else class="rounded-md border border-border bg-surface overflow-hidden">
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th v-for="col in headers" :key="col.key" :class="col.align === 'right' ? 'text-right' : ''">
                {{ col.label }}
              </th>
              <th v-if="farm.isOwner" class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, idx) in filteredRows" :key="String(row.id ?? row.item_id ?? idx)">
              <td
                v-for="col in headers"
                :key="col.key"
                :class="col.align === 'right' ? 'text-right tabular-nums' : ''"
              >
                <StatusChip
                  v-if="col.key === 'active'"
                  :tone="row.active ? 'ok' : 'stale'"
                  :label="row.active ? 'Aktif' : 'Arsip'"
                />
                <span v-else>{{ formatCell(col.key, row[col.key]) }}</span>
              </td>
              <td v-if="farm.isOwner" class="text-right">
                <BaseButton size="sm" variant="ghost" @click="openEdit(row)">
                  <Pencil :size="13" />
                  <span>Ubah</span>
                </BaseButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <MasterFormDrawer
      v-if="farm.isOwner && farm.currentFarmId"
      :open="drawerOpen"
      :farm-id="farm.currentFarmId"
      :slug="currentSlug"
      :title="currentMeta.label"
      :record="editingRecord"
      @close="drawerOpen = false"
      @saved="handleSaved"
    />
  </div>
</template>
