<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { RotateCw, Plus, Wallet, Package, CalendarClock, TrendingUp } from '@lucide/vue'
import {
  getFinanceSummary,
  listPayables,
  listRecentJournals,
  type FinanceSummary,
  type JournalEntrySummary,
  type PayableRow,
} from '@/services/finance'
import { isRpcNotDeployedError } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import { useFarmStore } from '@/stores/farm'
import { useUiStore } from '@/stores/ui'
import { formatDateOnly, formatDateTime, formatIDR } from '@/composables/useFormatting'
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
const summary = ref<FinanceSummary | null>(null)
const openPayables = ref<PayableRow[]>([])
const journals = ref<JournalEntrySummary[]>([])

const expenseOpen = ref(false)
const payOpen = ref(false)
const selectedPayable = ref<PayableRow | null>(null)

function openPay(row: PayableRow) {
  selectedPayable.value = row
  payOpen.value = true
}

function sourceLabel(type: string): string {
  const map: Record<string, string> = {
    opening: 'Stok Awal',
    purchase: 'Pembelian',
    feeding: 'Pakan',
    stocking: 'Tebar Bibit',
    expense: 'Pengeluaran',
    payment: 'Pelunasan',
    sale: 'Penjualan',
    harvest: 'Panen',
  }
  return map[type] ?? type
}

async function loadAll() {
  const farmId = farm.currentFarmId
  if (!farmId) return
  loading.value = true
  error.value = null
  rpcMissing.value = false
  try {
    const [sumRes, payRes, jrnRes] = await Promise.all([
      getFinanceSummary(farmId),
      listPayables(farmId),
      listRecentJournals(farmId, 20),
    ])
    summary.value = sumRes
    openPayables.value = payRes.filter((p) => p.status !== 'settled').slice(0, 6)
    journals.value = jrnRes
  } catch (err) {
    if (isRpcNotDeployedError(err, 'get_finance_summary') || isRpcNotDeployedError(err, 'list_payables')) {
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
        <h1 class="text-lg font-semibold tracking-tight text-ink">Ringkasan Keuangan</h1>
        <p class="mt-0.5 text-xs text-muted">
          Posisi kas, persediaan, biaya produksi, utang tempo, dan transaksi terbaru.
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
      title="Layanan keuangan belum aktif"
      message="Hubungi administrator untuk mengaktifkan ringkasan keuangan dan daftar tempo."
    />

    <StateBanner v-if="error" tone="danger" :message="error.message" retryable @retry="loadAll" />

    <section class="grid grid-cols-2 gap-4 xl:grid-cols-4">
      <KpiCard
        label="Saldo Kas"
        :value="summary ? formatIDR(summary.cash_balance) : '—'"
        :icon="Wallet"
        :loading="loading"
      />
      <KpiCard
        label="Nilai Persediaan"
        :value="summary ? formatIDR(summary.inventory_value) : '—'"
        hint="Stok pakan & bahan"
        :icon="Package"
        :loading="loading"
      />
      <KpiCard
        label="Utang Tempo Aktif"
        :value="summary ? formatIDR(summary.payable_total) : '—'"
        :hint="summary && summary.overdue_count > 0 ? `${summary.overdue_count} lewat jatuh tempo` : `${summary?.payable_count ?? 0} tagihan aktif`"
        :icon="CalendarClock"
        :tone="summary && summary.overdue_count > 0 ? 'danger' : summary && summary.payable_count > 0 ? 'warn' : 'default'"
        :loading="loading"
      />
      <KpiCard
        label="Biaya Produksi Berjalan"
        :value="summary ? formatIDR(summary.wip_value) : '—'"
        hint="Bibit, pakan & biaya siklus"
        :icon="TrendingUp"
        :loading="loading"
      />
    </section>

    <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <!-- Tempo Snapshot -->
      <section class="card-surface overflow-hidden">
        <div class="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div>
            <h2 class="text-sm font-semibold text-ink">Tagihan Tempo Belum Lunas</h2>
            <p class="text-[11px] text-subtle">Pembelian stok &amp; pengeluaran tempo terdekat</p>
          </div>
          <RouterLink to="/payables" class="text-xs font-medium text-accent hover:underline">
            Lihat semua
          </RouterLink>
        </div>

        <div v-if="openPayables.length === 0" class="p-5">
          <EmptyState
            title="Tidak ada utang tempo"
            description="Seluruh transaksi pembelian dan pengeluaran sudah lunas atau tunai."
          />
        </div>

        <div v-else class="overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Pihak / Keterangan</th>
                <th>Jatuh Tempo</th>
                <th class="text-right">Sisa</th>
                <th class="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in openPayables" :key="`${p.payable_kind}-${p.payable_id}`">
                <td>
                  <div class="font-medium text-ink">{{ p.party_name }}</div>
                  <div class="text-[11px] text-muted">{{ p.description }}</div>
                </td>
                <td class="tabular-nums whitespace-nowrap">
                  <StatusChip
                    v-if="p.is_overdue"
                    tone="danger"
                    :label="p.due_date ? formatDateOnly(p.due_date) : 'Jatuh tempo'"
                  />
                  <span v-else class="text-xs text-muted">
                    {{ p.due_date ? formatDateOnly(p.due_date) : '—' }}
                  </span>
                </td>
                <td class="text-right tabular-nums font-semibold text-ink whitespace-nowrap">
                  {{ formatIDR(p.remaining_amount) }}
                </td>
                <td class="text-right">
                  <BaseButton size="sm" variant="ghost" @click="openPay(p)">Bayar</BaseButton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Recent Journals -->
      <section class="card-surface overflow-hidden">
        <div class="border-b border-border px-5 py-3.5">
          <h2 class="text-sm font-semibold text-ink">Transaksi Terbaru</h2>
          <p class="text-[11px] text-subtle">Riwayat pencatatan keuangan yang telah diposting</p>
        </div>

        <div v-if="journals.length === 0" class="p-5">
          <p class="text-xs text-muted">Belum ada transaksi tercatat.</p>
        </div>

        <div v-else class="overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Jenis</th>
                <th>Keterangan</th>
                <th class="text-right">Nominal</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="j in journals" :key="j.id">
                <td class="text-xs text-muted tabular-nums whitespace-nowrap">
                  {{ formatDateTime(j.event_at, farm.timezone) }}
                </td>
                <td>
                  <StatusChip :label="sourceLabel(j.source_type)" :show-icon="false" />
                </td>
                <td class="text-xs text-ink max-w-[200px] truncate">{{ j.description || j.code }}</td>
                <td class="text-right tabular-nums font-medium text-ink whitespace-nowrap">
                  {{ formatIDR(j.total_debit) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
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
