<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Package, RotateCw, Plus, ArrowDownToLine, Utensils } from '@lucide/vue'
import {
  bootstrapAccountingDefaults,
  listInventoryBalances,
  listInventoryMovements,
  loadInventoryRefs,
  type InventoryBalanceView,
  type InventoryMovementView,
  type InventoryRefOption,
} from '@/services/inventory'
import { isRpcNotDeployedError } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import { useFarmStore } from '@/stores/farm'
import { useUiStore } from '@/stores/ui'
import { formatDateTime, formatIDR, formatNumber } from '@/composables/useFormatting'
import type { AppError } from '@/types/domain'
import KpiCard from '@/components/ui/KpiCard.vue'
import StatusChip from '@/components/ui/StatusChip.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import StockReceiptDrawer from '@/features/inventory/StockReceiptDrawer.vue'
import FeedLogDrawer from '@/features/inventory/FeedLogDrawer.vue'

const farm = useFarmStore()
const ui = useUiStore()

const activeTab = ref<'balances' | 'movements'>('balances')
const loading = ref(false)
const bootstrapping = ref(false)
const error = ref<AppError | null>(null)
const rpcMissing = ref(false)

const balances = ref<InventoryBalanceView[]>([])
const movements = ref<InventoryMovementView[]>([])
const items = ref<InventoryRefOption[]>([])
const locations = ref<InventoryRefOption[]>([])
const suppliers = ref<InventoryRefOption[]>([])
const activeCyclePonds = ref<InventoryRefOption[]>([])
const hasCoaAndPeriod = ref(true)

const receiptDrawerOpen = ref(false)
const receiptMode = ref<'opening' | 'purchase'>('opening')
const feedDrawerOpen = ref(false)

const totalQtyFeed = computed(() =>
  balances.value
    .filter((b) => b.kind === 'feed')
    .reduce((sum, b) => sum + b.qty, 0),
)

const totalValue = computed(() =>
  balances.value.reduce((sum, b) => sum + (b.value ?? 0), 0),
)

function openReceipt(mode: 'opening' | 'purchase') {
  receiptMode.value = mode
  receiptDrawerOpen.value = true
}

async function loadAll() {
  const farmId = farm.currentFarmId
  if (!farmId) return
  loading.value = true
  error.value = null
  rpcMissing.value = false
  try {
    const [balRes, refs] = await Promise.all([
      listInventoryBalances(farmId, farm.isOwner),
      loadInventoryRefs(farmId, farm.isOwner),
    ])
    balances.value = balRes
    items.value = refs.items
    locations.value = refs.locations
    suppliers.value = refs.suppliers
    activeCyclePonds.value = refs.activeCyclePonds
    hasCoaAndPeriod.value = refs.hasCoaAndPeriod

    if (farm.isOwner) {
      movements.value = await listInventoryMovements(farmId)
    } else {
      movements.value = []
    }
  } catch (err) {
    if (isRpcNotDeployedError(err, 'list_inventory_qty_safe')) {
      rpcMissing.value = true
    } else {
      error.value = normalizeError(err)
    }
  } finally {
    loading.value = false
  }
}

async function handleBootstrap() {
  const farmId = farm.currentFarmId
  if (!farmId) return
  bootstrapping.value = true
  try {
    await bootstrapAccountingDefaults(farmId, new Date().getFullYear())
    ui.pushToast('Akun COA standar dan periode akuntansi terbuka berhasil disiapkan.', 'ok')
    await loadAll()
  } catch (err) {
    if (isRpcNotDeployedError(err, 'bootstrap_accounting_defaults')) {
      rpcMissing.value = true
    } else {
      ui.pushToast(normalizeError(err).message, 'danger')
    }
  } finally {
    bootstrapping.value = false
  }
}

async function handlePosted(message: string) {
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
        <h1 class="text-lg font-semibold text-navy">Persediaan &amp; Pakan</h1>
        <p class="text-xs text-muted">
          Valuasi <strong>Moving Weighted Average (MWA)</strong>. Pembelian menambah persediaan dan belum dihitung sebagai biaya siklus.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <BaseButton size="sm" :loading="loading" @click="loadAll">
          <RotateCw :size="13" />
          <span>Muat Ulang</span>
        </BaseButton>
        <BaseButton size="sm" @click="feedDrawerOpen = true">
          <Utensils :size="13" />
          <span>Catat Pakan</span>
        </BaseButton>
        <template v-if="farm.isOwner">
          <BaseButton size="sm" @click="openReceipt('opening')">
            <Plus :size="13" />
            <span>Stok Awal</span>
          </BaseButton>
          <BaseButton size="sm" variant="primary" @click="openReceipt('purchase')">
            <ArrowDownToLine :size="13" />
            <span>Penerimaan Pembelian</span>
          </BaseButton>
        </template>
      </div>
    </div>

    <StateBanner
      v-if="rpcMissing"
      tone="warn"
      title="RPC persediaan belum terpasang"
      message="Jalankan file supabase/proposed_migrations/202612260003_inventory_rpcs.sql di SQL Editor Supabase untuk mengaktifkan stok awal, penerimaan pembelian, dan tampilan aman operator."
    />

    <StateBanner
      v-if="farm.isOwner && !hasCoaAndPeriod && !loading"
      tone="warn"
      title="Pencatatan otomatis tahun ini belum diaktifkan"
      message="Klik tombol di bawah sekali saja agar sistem menyiapkan pos pencatatan uang standar (Kas, Persediaan, Utang, Modal) untuk tahun 2026. Anda tidak perlu mengaturnya manual."
    />
    <div v-if="farm.isOwner && !hasCoaAndPeriod && !loading" class="-mt-2">
      <BaseButton size="sm" variant="primary" :loading="bootstrapping" @click="handleBootstrap">
        Aktifkan Pencatatan Otomatis {{ new Date().getFullYear() }}
      </BaseButton>
    </div>

    <StateBanner v-if="error" tone="danger" :message="error.message" retryable @retry="loadAll" />

    <section class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <KpiCard
        label="Total Stok Pakan"
        :value="`${formatNumber(totalQtyFeed, 2)} kg`"
        hint="Akumulasi seluruh gudang"
        :icon="Package"
        :loading="loading"
      />
      <KpiCard
        label="Total Baris Saldo"
        :value="formatNumber(balances.length, 0)"
        hint="Per kombinasi SKU & lokasi"
        :loading="loading"
      />
      <KpiCard
        v-if="farm.isOwner"
        label="Total Nilai Persediaan (Owner)"
        :value="formatIDR(totalValue)"
        hint="Rekonsiliasi dengan buku besar 1200"
        :loading="loading"
      />
      <KpiCard
        v-else
        label="Akses Nilai Biaya"
        value="Dibatasi"
        hint="Khusus peran Pemilik (Owner)"
      />
    </section>

    <div class="overflow-x-auto border-b border-border">
      <nav class="flex gap-1">
        <button
          type="button"
          class="border-b-2 px-3 py-2 text-xs font-medium cursor-pointer"
          :class="activeTab === 'balances' ? 'border-accent text-navy' : 'border-transparent text-muted hover:text-ink'"
          @click="activeTab = 'balances'"
        >
          Saldo Stok
        </button>
        <button
          v-if="farm.isOwner"
          type="button"
          class="border-b-2 px-3 py-2 text-xs font-medium cursor-pointer"
          :class="activeTab === 'movements' ? 'border-accent text-navy' : 'border-transparent text-muted hover:text-ink'"
          @click="activeTab = 'movements'"
        >
          Mutasi Stok (Owner)
        </button>
      </nav>
    </div>

    <!-- Balances Tab -->
    <template v-if="activeTab === 'balances'">
      <div v-if="loading && balances.length === 0" class="rounded-md border border-border bg-surface p-6 text-xs text-muted">
        Memuat saldo persediaan...
      </div>
      <EmptyState
        v-else-if="balances.length === 0"
        :icon="Package"
        title="Belum ada saldo persediaan"
        description="Mulai dengan menambahkan Satuan (kg), Lokasi Gudang, dan Item Pakan di Master Data, lalu klik Stok Awal atau Penerimaan Pembelian."
      />
      <div v-else class="rounded-md border border-border bg-surface overflow-hidden">
        <div class="overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Nama Item</th>
                <th>Jenis</th>
                <th>Gudang</th>
                <th class="text-right">Stok</th>
                <template v-if="farm.isOwner">
                  <th class="text-right">Harga / Sak</th>
                  <th class="text-right">Total Nilai</th>
                </template>
              </tr>
            </thead>
            <tbody>
              <tr v-for="b in balances" :key="`${b.item_id}-${b.location_id}`">
                <td class="font-semibold text-navy">{{ b.sku }}</td>
                <td class="text-ink">{{ b.name }}</td>
                <td><StatusChip :label="b.kind" :show-icon="false" /></td>
                <td class="text-muted">{{ b.location_code }} — {{ b.location_name }}</td>
                <td class="text-right tabular-nums whitespace-nowrap">
                  <div class="font-medium text-ink">
                    {{ formatNumber(b.qty, 2) }} {{ b.unit_code }}
                  </div>
                  <div v-if="b.pack_factor > 1" class="text-[11px] text-muted">
                    {{ formatNumber(b.qty / b.pack_factor, 2) }} sak (@ {{ formatNumber(b.pack_factor, 0) }} kg)
                  </div>
                </td>
                <template v-if="farm.isOwner">
                  <td class="text-right tabular-nums whitespace-nowrap">
                    <template v-if="b.unit_cost !== null && b.pack_factor > 1">
                      <div class="font-medium text-navy">
                        {{ formatIDR(b.unit_cost * b.pack_factor, { decimals: 0 }) }} / sak
                      </div>
                      <div class="text-[11px] text-muted">
                        {{ formatIDR(b.unit_cost, { decimals: 0 }) }} / kg
                      </div>
                    </template>
                    <template v-else-if="b.unit_cost !== null">
                      <div class="font-medium text-navy">
                        {{ formatIDR(b.unit_cost, { decimals: 2 }) }} / kg
                      </div>
                    </template>
                    <template v-else>—</template>
                  </td>
                  <td class="text-right tabular-nums font-medium text-ink whitespace-nowrap">
                    {{ formatIDR(b.value) }}
                  </td>
                </template>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- Movements Tab (Owner Only) -->
    <template v-else-if="farm.isOwner">
      <EmptyState
        v-if="movements.length === 0"
        title="Belum ada mutasi stok"
        description="Mutasi masuk/keluar bersifat immutable dan selalu tertaut ke jurnal seimbang."
      />
      <div v-else class="rounded-md border border-border bg-surface overflow-hidden">
        <div class="overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Sumber</th>
                <th>Item</th>
                <th>Gudang</th>
                <th class="text-right">Qty</th>
                <th class="text-right">Harga Satuan</th>
                <th class="text-right">Nilai</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in movements" :key="m.id">
                <td class="tabular-nums text-muted whitespace-nowrap">
                  {{ formatDateTime(m.event_at, farm.timezone) }}
                </td>
                <td>
                  <StatusChip
                    :tone="m.qty_signed > 0 ? 'ok' : 'warn'"
                    :label="m.source_type"
                    :show-icon="false"
                  />
                </td>
                <td>
                  <div class="font-medium text-ink">{{ m.item_sku }}</div>
                  <div class="text-[11px] text-muted">{{ m.item_name }}</div>
                </td>
                <td class="text-muted">{{ m.location_code }}</td>
                <td class="text-right tabular-nums font-medium" :class="m.qty_signed > 0 ? 'text-ok' : 'text-danger'">
                  {{ m.qty_signed > 0 ? '+' : '' }}{{ formatNumber(m.qty_signed, 2) }}
                </td>
                <td class="text-right tabular-nums text-muted">{{ formatIDR(m.unit_cost, { decimals: 2 }) }}</td>
                <td class="text-right tabular-nums font-medium text-ink">{{ formatIDR(m.value_signed) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <StockReceiptDrawer
      v-if="farm.isOwner && farm.currentFarmId"
      :open="receiptDrawerOpen"
      :farm-id="farm.currentFarmId"
      :mode="receiptMode"
      :items="items"
      :locations="locations"
      :suppliers="suppliers"
      @close="receiptDrawerOpen = false"
      @posted="handlePosted"
      @refs-changed="loadAll"
    />

    <FeedLogDrawer
      v-if="farm.currentFarmId"
      :open="feedDrawerOpen"
      :farm-id="farm.currentFarmId"
      :active-cycle-ponds="activeCyclePonds"
      :items="items"
      :locations="locations"
      @close="feedDrawerOpen = false"
      @posted="handlePosted"
    />
  </div>
</template>
