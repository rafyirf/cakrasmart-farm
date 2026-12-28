<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RotateCw, Plus, CalendarClock, AlertTriangle, CheckCircle2, Wallet } from '@lucide/vue'
import { listPayables, type PayableKind, type PayableRow } from '@/services/finance'
import { isRpcNotDeployedError } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import { useFarmStore } from '@/stores/farm'
import { useUiStore } from '@/stores/ui'
import { formatDateOnly, formatIDR, formatNumber } from '@/composables/useFormatting'
import type { AppError } from '@/types/domain'
import KpiCard from '@/components/ui/KpiCard.vue'
import StatusChip from '@/components/ui/StatusChip.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import ExpenseDrawer from '@/features/finance/ExpenseDrawer.vue'
import PayablePaymentDrawer from '@/features/finance/PayablePaymentDrawer.vue'

const farm = useFarmStore()
const ui = useUiStore()

const loading = ref(false)
const rpcMissing = ref(false)
const error = ref<AppError | null>(null)
const rows = ref<PayableRow[]>([])
const statusFilter = ref<'unpaid' | 'overdue' | 'settled' | 'all'>('unpaid')
const kindFilter = ref<'all' | PayableKind>('all')

const expenseOpen = ref(false)
const payOpen = ref(false)
const selectedPayable = ref<PayableRow | null>(null)

const totalRemaining = computed(() =>
  rows.value.filter((r) => r.status !== 'settled').reduce((s, r) => s + r.remaining_amount, 0),
)
const overdueRemaining = computed(() =>
  rows.value.filter((r) => r.is_overdue).reduce((s, r) => s + r.remaining_amount, 0),
)
const unpaidCount = computed(() => rows.value.filter((r) => r.status !== 'settled').length)
const settledCount = computed(() => rows.value.filter((r) => r.status === 'settled').length)

const filteredRows = computed(() =>
  rows.value.filter((r) => {
    if (kindFilter.value !== 'all' && r.payable_kind !== kindFilter.value) return false
    if (statusFilter.value === 'unpaid') return r.status !== 'settled'
    if (statusFilter.value === 'overdue') return r.is_overdue
    if (statusFilter.value === 'settled') return r.status === 'settled'
    return true
  }),
)

function kindLabel(kind: PayableKind): string {
  switch (kind) {
    case 'purchase':
      return 'Pembelian Stok'
    case 'stocking':
      return 'Tebar Bibit'
    default:
      return 'Pengeluaran'
  }
}

function statusMeta(row: PayableRow): { tone: 'ok' | 'warn' | 'danger' | 'neutral'; label: string } {
  if (row.status === 'settled') return { tone: 'ok', label: 'Lunas' }
  if (row.is_overdue) return { tone: 'danger', label: 'Jatuh tempo' }
  if (row.status === 'partial') return { tone: 'warn', label: 'Sebagian' }
  return { tone: 'warn', label: 'Belum lunas' }
}

function openPay(row: PayableRow) {
  selectedPayable.value = row
  payOpen.value = true
}

async function loadAll() {
  const farmId = farm.currentFarmId
  if (!farmId) return
  loading.value = true
  error.value = null
  rpcMissing.value = false
  try {
    rows.value = await listPayables(farmId)
  } catch (err) {
    if (isRpcNotDeployedError(err, 'list_payables')) {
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
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold tracking-tight text-ink">Utang &amp; Tempo</h1>
        <p class="mt-0.5 text-xs text-muted">
          Daftar seluruh transaksi pembelian dan pengeluaran dengan pembayaran tempo.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <BaseButton size="sm" :loading="loading" @click="loadAll">
          <RotateCw :size="13" />
          <span>Muat ulang</span>
        </BaseButton>
        <BaseButton size="sm" variant="primary" @click="expenseOpen = true">
          <Plus :size="14" />
          <span>Catat Transaksi</span>
        </BaseButton>
      </div>
    </div>

    <StateBanner
      v-if="rpcMissing"
      tone="warn"
      title="Layanan utang tempo belum aktif"
      message="Hubungi administrator untuk mengaktifkan fitur daftar dan pelunasan transaksi tempo."
    />

    <StateBanner v-if="error" tone="danger" :message="error.message" retryable @retry="loadAll" />

    <section class="grid grid-cols-2 gap-4 xl:grid-cols-4">
      <KpiCard
        label="Total Sisa Tempo"
        :value="formatIDR(totalRemaining)"
        :icon="Wallet"
        :loading="loading"
      />
      <KpiCard
        label="Lewat Jatuh Tempo"
        :value="formatIDR(overdueRemaining)"
        :icon="AlertTriangle"
        :tone="overdueRemaining > 0 ? 'danger' : 'default'"
        :loading="loading"
      />
      <KpiCard
        label="Tagihan Aktif"
        :value="formatNumber(unpaidCount, 0)"
        :icon="CalendarClock"
        :tone="unpaidCount > 0 ? 'warn' : 'default'"
        :loading="loading"
      />
      <KpiCard
        label="Sudah Lunas"
        :value="formatNumber(settledCount, 0)"
        :icon="CheckCircle2"
        :tone="settledCount > 0 ? 'ok' : 'default'"
        :loading="loading"
      />
    </section>

    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="inline-flex rounded-[6px] border border-border bg-canvas p-0.5">
        <button
          v-for="tab in [
            { key: 'unpaid', label: 'Belum Lunas' },
            { key: 'overdue', label: 'Jatuh Tempo' },
            { key: 'settled', label: 'Lunas' },
            { key: 'all', label: 'Semua' },
          ]"
          :key="tab.key"
          type="button"
          class="rounded-[5px] px-2.5 py-1 text-xs font-medium cursor-pointer"
          :class="
            statusFilter === tab.key
              ? 'bg-surface text-brand border border-border shadow-xs'
              : 'text-muted hover:text-ink border border-transparent'
          "
          @click="statusFilter = tab.key as typeof statusFilter"
        >
          {{ tab.label }}
        </button>
      </div>

      <select
        v-model="kindFilter"
        aria-label="Filter jenis transaksi"
        class="h-8 rounded-[6px] border border-border bg-surface px-2.5 text-xs text-ink"
      >
        <option value="all">Semua jenis</option>
        <option value="purchase">Pembelian Stok</option>
        <option value="stocking">Pembelian Bibit</option>
        <option value="expense">Pengeluaran Lain</option>
      </select>
    </div>

    <div v-if="loading && rows.length === 0" class="card-surface p-6 text-xs text-muted">
      Memuat daftar transaksi tempo…
    </div>

    <EmptyState
      v-else-if="filteredRows.length === 0"
      :icon="CalendarClock"
      title="Tidak ada transaksi tempo"
      description="Transaksi pembelian pakan atau pengeluaran lainnya dengan metode Tempo akan muncul di sini."
    />

    <div v-else class="card-surface overflow-hidden">
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Kode / Jenis</th>
              <th>Pihak &amp; Keterangan</th>
              <th>Jatuh Tempo</th>
              <th class="text-right">Total</th>
              <th class="text-right">Sisa</th>
              <th>Status</th>
              <th class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in filteredRows" :key="`${r.payable_kind}-${r.payable_id}`">
              <td>
                <div class="font-semibold text-ink tabular-nums">{{ r.code }}</div>
                <div class="text-[11px] text-subtle">{{ kindLabel(r.payable_kind) }}</div>
              </td>
              <td>
                <div class="font-medium text-ink">{{ r.party_name }}</div>
                <div class="text-[11px] text-muted">{{ r.description }}</div>
              </td>
              <td class="tabular-nums text-muted whitespace-nowrap">
                {{ r.due_date ? formatDateOnly(r.due_date) : '—' }}
              </td>
              <td class="text-right tabular-nums text-muted whitespace-nowrap">
                {{ formatIDR(r.amount) }}
              </td>
              <td class="text-right tabular-nums font-semibold text-ink whitespace-nowrap">
                {{ formatIDR(r.remaining_amount) }}
              </td>
              <td>
                <StatusChip :tone="statusMeta(r).tone" :label="statusMeta(r).label" />
              </td>
              <td class="text-right">
                <BaseButton
                  v-if="r.status !== 'settled'"
                  size="sm"
                  variant="secondary"
                  @click="openPay(r)"
                >
                  Bayar
                </BaseButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <ExpenseDrawer
      v-if="farm.currentFarmId"
      :open="expenseOpen"
      :farm-id="farm.currentFarmId"
      @close="expenseOpen = false"
      @saved="handleSaved"
    />

    <PayablePaymentDrawer
      v-if="farm.currentFarmId"
      :open="payOpen"
      :farm-id="farm.currentFarmId"
      :payable="selectedPayable"
      @close="payOpen = false"
      @paid="handleSaved"
    />
  </div>
</template>
