<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RotateCcw } from '@lucide/vue'
import {
  calculateFeedRequirement,
  calculatePhaseBreakdown,
  DEFAULT_FEED_PHASES,
  estimateDurationDaysBySgr,
  type FeedPhaseInput,
} from '@/services/calculator'
import { listInventoryBalances } from '@/services/inventory'
import { useFarmStore } from '@/stores/farm'
import { formatDateOnly, formatIDR, formatNumber } from '@/composables/useFormatting'
import BaseButton from '@/components/ui/BaseButton.vue'
import StatusChip from '@/components/ui/StatusChip.vue'

const farm = useFarmStore()

const stockCount = ref(3000)
const initialWeightG = ref(10)
const harvestWeightG = ref(120)
const survivalRatePct = ref(90)
const fcr = ref(1.2)
const bufferPct = ref(5)
const sackKg = ref(30)
const pricePerSack = ref(420500)
const durationMode = ref<'auto' | 'manual'>('auto')
const targetSgrPct = ref(3.5)
const manualCycleDays = ref(90)
const startDate = ref(new Date().toISOString().slice(0, 10))
const sellPricePerKg = ref(22000)
const seedPricePerFish = ref(300)
const usePhaseBreakdown = ref(true)
const currentFeedStockKg = ref(0)

const phases = ref<FeedPhaseInput[]>(DEFAULT_FEED_PHASES.map((p) => ({ ...p })))

const autoCycleDays = computed(
  () =>
    estimateDurationDaysBySgr(
      Number(initialWeightG.value),
      Number(harvestWeightG.value),
      Number(targetSgrPct.value),
    ) ?? 90,
)

const cycleDays = computed(() =>
  durationMode.value === 'auto' ? autoCycleDays.value : Number(manualCycleDays.value),
)

const result = computed(() =>
  calculateFeedRequirement({
    stockCount: Number(stockCount.value),
    initialWeightG: Number(initialWeightG.value),
    harvestWeightG: Number(harvestWeightG.value),
    survivalRatePct: Number(survivalRatePct.value),
    fcr: Number(fcr.value),
    bufferPct: Number(bufferPct.value),
    sackKg: Number(sackKg.value),
    pricePerSack: Number(pricePerSack.value),
    cycleDays: Number(cycleDays.value),
    currentStockKg: currentFeedStockKg.value,
    startDate: startDate.value,
    sellPricePerKg: Number(sellPricePerKg.value),
    seedPricePerFish: Number(seedPricePerFish.value),
  }),
)

const phaseBreakdown = computed(() =>
  calculatePhaseBreakdown(result.value.totalFeedKg, phases.value),
)

const theoreticalOnly = computed(() =>
  calculateFeedRequirement({
    stockCount: Number(stockCount.value),
    initialWeightG: Number(initialWeightG.value),
    harvestWeightG: Number(harvestWeightG.value),
    survivalRatePct: Number(survivalRatePct.value),
    fcr: Number(fcr.value),
    bufferPct: 0,
    sackKg: Number(sackKg.value),
    pricePerSack: Number(pricePerSack.value),
    cycleDays: Number(cycleDays.value),
    currentStockKg: 0,
  }),
)

function resetDefaults() {
  stockCount.value = 3000
  initialWeightG.value = 10
  harvestWeightG.value = 120
  survivalRatePct.value = 90
  fcr.value = 1.2
  bufferPct.value = 5
  sackKg.value = 30
  pricePerSack.value = 420500
  durationMode.value = 'auto'
  targetSgrPct.value = 3.5
  manualCycleDays.value = 90
  startDate.value = new Date().toISOString().slice(0, 10)
  sellPricePerKg.value = 22000
  seedPricePerFish.value = 300
  phases.value = DEFAULT_FEED_PHASES.map((p) => ({ ...p }))
}

async function loadWarehouseFeedStock() {
  const farmId = farm.currentFarmId
  if (!farmId) return
  try {
    const balances = await listInventoryBalances(farmId, farm.isOwner)
    currentFeedStockKg.value = balances
      .filter((b) => b.kind === 'feed')
      .reduce((s, b) => s + b.qty, 0)
  } catch {
    currentFeedStockKg.value = 0
  }
}

onMounted(loadWarehouseFeedStock)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold tracking-tight text-ink">Kalkulator Kebutuhan Pakan</h1>
        <p class="mt-0.5 text-xs text-muted">
          Hitung kebutuhan pakan teoretis sekaligus penyesuaian lapangan (cadangan, pembagian fase pelet, sak, dan biaya).
        </p>
      </div>
      <BaseButton size="sm" @click="resetDefaults">
        <RotateCcw :size="13" />
        <span>Reset</span>
      </BaseButton>
    </div>

    <div class="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <!-- Left: Inputs -->
      <section class="card-surface p-5 xl:col-span-5 space-y-4">
        <h2 class="text-sm font-semibold text-ink">Parameter Kolam &amp; Target</h2>

        <div>
          <label for="calc-stock" class="mb-1 block text-xs font-medium text-ink">Jumlah tebar (ekor)</label>
          <input
            id="calc-stock"
            v-model.number="stockCount"
            type="number"
            min="1"
            step="100"
            class="h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm font-medium tabular-nums text-ink"
          />
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="calc-w0" class="mb-1 block text-xs font-medium text-ink">Bobot awal (gram)</label>
            <input
              id="calc-w0"
              v-model.number="initialWeightG"
              type="number"
              min="0.5"
              step="0.5"
              class="h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm tabular-nums text-ink"
            />
          </div>
          <div>
            <label for="calc-wt" class="mb-1 block text-xs font-medium text-ink">Bobot panen (gram)</label>
            <input
              id="calc-wt"
              v-model.number="harvestWeightG"
              type="number"
              min="1"
              step="5"
              class="h-10 w-full rounded-[6px] border border-border bg-surface px-3 text-sm tabular-nums text-ink"
            />
          </div>
        </div>

        <!-- SR Slider -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-xs">
            <label for="calc-sr" class="font-medium text-ink">Survival rate (SR)</label>
            <span class="font-semibold text-brand tabular-nums">{{ survivalRatePct }}%</span>
          </div>
          <input
            id="calc-sr"
            v-model.number="survivalRatePct"
            type="range"
            min="50"
            max="100"
            step="1"
            class="w-full accent-[#064E4E] cursor-pointer"
          />
        </div>

        <!-- FCR Slider -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-xs">
            <label for="calc-fcr" class="font-medium text-ink">Target FCR</label>
            <span class="font-semibold text-brand tabular-nums">{{ fcr.toFixed(2) }}</span>
          </div>
          <input
            id="calc-fcr"
            v-model.number="fcr"
            type="range"
            min="0.8"
            max="2.0"
            step="0.05"
            class="w-full accent-[#064E4E] cursor-pointer"
          />
        </div>

        <div class="border-t border-border pt-4 space-y-3">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-subtle">Penyesuaian Lapangan</h3>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between text-xs">
              <label for="calc-buffer" class="font-medium text-ink">Cadangan / buffer susut</label>
              <span class="font-semibold text-brand tabular-nums">+{{ bufferPct }}%</span>
            </div>
            <input
              id="calc-buffer"
              v-model.number="bufferPct"
              type="range"
              min="0"
              max="20"
              step="1"
              class="w-full accent-[#0D9488] cursor-pointer"
            />
            <p class="text-[11px] text-subtle">
              Antisipasi pakan tercecer, nafsu makan tinggi, atau kematian bertahap.
            </p>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="mb-1 block text-xs font-medium text-ink">Isi sak (kg)</label>
              <select
                v-model.number="sackKg"
                class="h-9 w-full rounded-[6px] border border-border bg-surface px-2 text-xs tabular-nums"
              >
                <option :value="20">20 kg</option>
                <option :value="30">30 kg</option>
                <option :value="50">50 kg</option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-ink">Harga / sak</label>
              <input
                v-model.number="pricePerSack"
                type="number"
                min="0"
                step="5000"
                class="h-9 w-full rounded-[6px] border border-border bg-surface px-2 text-xs tabular-nums"
              />
            </div>
          </div>

          <div class="border-t border-border pt-3 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <label class="text-xs font-medium text-ink">Durasi siklus (hari)</label>
              <div class="inline-flex rounded-[6px] border border-border bg-canvas p-0.5">
                <button
                  type="button"
                  class="rounded-[4px] px-2 py-0.5 text-[11px] font-medium cursor-pointer"
                  :class="durationMode === 'auto' ? 'bg-surface text-brand border border-border' : 'text-muted hover:text-ink border border-transparent'"
                  @click="durationMode = 'auto'"
                >
                  Otomatis (SGR)
                </button>
                <button
                  type="button"
                  class="rounded-[4px] px-2 py-0.5 text-[11px] font-medium cursor-pointer"
                  :class="durationMode === 'manual' ? 'bg-surface text-brand border border-border' : 'text-muted hover:text-ink border border-transparent'"
                  @click="manualCycleDays = autoCycleDays; durationMode = 'manual'"
                >
                  Manual
                </button>
              </div>
            </div>

            <div v-if="durationMode === 'auto'" class="rounded-[6px] border border-border bg-canvas p-3 space-y-2">
              <div class="flex items-center justify-between text-xs">
                <span class="text-muted">Laju pertumbuhan (SGR)</span>
                <span class="font-semibold text-brand tabular-nums">{{ targetSgrPct.toFixed(1) }}% / hari</span>
              </div>
              <input
                v-model.number="targetSgrPct"
                type="range"
                min="2.0"
                max="5.5"
                step="0.1"
                class="w-full accent-[#064E4E] cursor-pointer"
              />
              <div class="flex items-center justify-between text-[11px] text-subtle">
                <span>Estimasi durasi: <strong class="text-ink tabular-nums">{{ autoCycleDays }} hari</strong></span>
                <span class="flex gap-1">
                  <button type="button" class="rounded border border-border bg-surface px-1.5 py-0.5 hover:text-brand cursor-pointer" @click="targetSgrPct = 2.8">Lambat</button>
                  <button type="button" class="rounded border border-border bg-surface px-1.5 py-0.5 hover:text-brand cursor-pointer" @click="targetSgrPct = 3.5">Normal</button>
                  <button type="button" class="rounded border border-border bg-surface px-1.5 py-0.5 hover:text-brand cursor-pointer" @click="targetSgrPct = 4.5">Cepat</button>
                </span>
              </div>
            </div>

            <input
              v-else
              v-model.number="manualCycleDays"
              type="number"
              min="1"
              step="1"
              class="h-9 w-full rounded-[6px] border border-border bg-surface px-2.5 text-xs tabular-nums"
            />
          </div>

          <div class="border-t border-border pt-3 space-y-2.5">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-subtle">Estimasi Panen &amp; Harga Jual</h3>
            <div>
              <label for="calc-start" class="mb-1 block text-xs font-medium text-ink">Tanggal tebar</label>
              <input
                id="calc-start"
                v-model="startDate"
                type="date"
                class="h-9 w-full rounded-[6px] border border-border bg-surface px-2.5 text-xs tabular-nums"
              />
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label for="calc-sell" class="mb-1 block text-xs font-medium text-ink">Harga jual / kg (Rp)</label>
                <input
                  id="calc-sell"
                  v-model.number="sellPricePerKg"
                  type="number"
                  min="0"
                  step="500"
                  class="h-9 w-full rounded-[6px] border border-border bg-surface px-2.5 text-xs tabular-nums"
                />
              </div>
              <div>
                <label for="calc-seed-price" class="mb-1 block text-xs font-medium text-ink">Harga bibit / ekor</label>
                <input
                  id="calc-seed-price"
                  v-model.number="seedPricePerFish"
                  type="number"
                  min="0"
                  step="10"
                  class="h-9 w-full rounded-[6px] border border-border bg-surface px-2.5 text-xs tabular-nums"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Right: Results -->
      <div class="xl:col-span-7 space-y-4">
        <section class="card-surface p-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div class="text-xs font-medium text-muted">Total kebutuhan pakan (termasuk buffer +{{ bufferPct }}%)</div>
              <div class="mt-1 text-3xl font-semibold tracking-tight text-brand tabular-nums">
                {{ result.valid ? `${formatNumber(result.totalFeedKg, 1)} kg` : '—' }}
              </div>
              <div v-if="result.valid && bufferPct > 0" class="mt-1 text-xs text-subtle tabular-nums">
                Teori dasar: {{ formatNumber(theoreticalOnly.totalFeedKg, 1) }} kg
                + cadangan {{ formatNumber(result.bufferFeedKg, 1) }} kg
              </div>
            </div>
            <StatusChip
              v-if="result.valid"
              tone="info"
              :label="`${result.sacksNeeded} sak @ ${sackKg} kg`"
            />
          </div>

          <div class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 border-t border-border pt-4 text-xs">
            <div>
              <div class="text-subtle">Target biomassa panen</div>
              <div class="mt-0.5 text-base font-semibold text-ink tabular-nums">
                {{ result.valid ? `${formatNumber(result.targetHarvestBiomassKg, 1)} kg` : '—' }}
              </div>
              <div class="text-[11px] text-subtle tabular-nums">
                {{ result.valid ? `${formatNumber(result.survivingFish, 0)} ekor hidup` : '' }}
              </div>
            </div>
            <div>
              <div class="text-subtle">Pertambahan bobot</div>
              <div class="mt-0.5 text-base font-semibold text-ink tabular-nums">
                {{ result.valid ? `${formatNumber(result.netGainKg, 1)} kg` : '—' }}
              </div>
              <div class="text-[11px] text-subtle tabular-nums">
                Awal {{ formatNumber(result.initialBiomassKg, 1) }} kg
              </div>
            </div>
            <div>
              <div class="text-subtle">Rata-rata / hari</div>
              <div class="mt-0.5 text-base font-semibold text-ink tabular-nums">
                {{ result.dailyAvgKg !== null ? `${formatNumber(result.dailyAvgKg, 2)} kg` : '—' }}
              </div>
              <div class="text-[11px] text-subtle tabular-nums">{{ cycleDays }} hari siklus</div>
            </div>
            <div v-if="farm.isOwner">
              <div class="text-subtle">Estimasi biaya pakan</div>
              <div class="mt-0.5 text-base font-semibold text-brand tabular-nums">
                {{ result.valid ? formatIDR(result.estimatedTotalCost) : '—' }}
              </div>
              <div class="text-[11px] text-subtle tabular-nums">
                {{ result.feedCostPerKgHarvest !== null ? `${formatIDR(result.feedCostPerKgHarvest, { decimals: 0 })}/kg panen` : '' }}
              </div>
            </div>
          </div>

          <!-- Comparison with actual warehouse stock -->
          <div
            v-if="result.valid && currentFeedStockKg > 0"
            class="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-canvas px-3.5 py-2.5 text-xs"
          >
            <span class="text-muted">
              Stok pakan tersedia di gudang:
              <strong class="text-ink tabular-nums">{{ formatNumber(currentFeedStockKg, 1) }} kg</strong>
            </span>
            <StatusChip
              v-if="result.shortageKg > 0"
              tone="warn"
              :label="`Perlu beli ~${result.shortageSacks} sak (${formatNumber(result.shortageKg, 1)} kg)`"
            />
            <StatusChip v-else tone="ok" label="Stok gudang mencukupi" />
          </div>
        </section>

        <!-- Harvest Timeline & Revenue Projection -->
        <section v-if="result.valid" class="card-surface p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-semibold text-ink">Estimasi Waktu &amp; Pendapatan Panen</h2>
              <p class="text-[11px] text-subtle">
                Proyeksi terpisah dari transaksi aktual. Sesuaikan harga jual per kg mengikuti pasar.
              </p>
            </div>
            <StatusChip tone="info" label="Proyeksi" :show-icon="false" />
          </div>

          <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div class="rounded-[6px] border border-border bg-canvas p-3">
              <div class="text-subtle">Estimasi Panen</div>
              <div class="mt-1 text-sm font-semibold text-ink tabular-nums">
                {{ result.estimatedHarvestDate ? formatDateOnly(result.estimatedHarvestDate) : '—' }}
              </div>
              <div class="mt-0.5 text-[11px] text-subtle tabular-nums">{{ cycleDays }} hari dari tebar</div>
            </div>
            <div class="rounded-[6px] border border-border bg-canvas p-3">
              <div class="text-subtle">Size &amp; ADG</div>
              <div class="mt-1 text-sm font-semibold text-ink tabular-nums">
                {{ result.targetSizePerKg ? `${formatNumber(result.targetSizePerKg, 1)} ekor/kg` : '—' }}
              </div>
              <div class="mt-0.5 text-[11px] text-subtle tabular-nums">
                {{ result.impliedAdgGPerDay ? `${formatNumber(result.impliedAdgGPerDay, 2)} g/hari` : '—' }}
              </div>
            </div>
            <div v-if="farm.isOwner" class="rounded-[6px] border border-border bg-canvas p-3">
              <div class="text-subtle">Estimasi Omzet</div>
              <div class="mt-1 text-sm font-semibold text-brand tabular-nums">
                {{ formatIDR(result.estimatedRevenue) }}
              </div>
              <div class="mt-0.5 text-[11px] text-subtle tabular-nums">
                {{ formatIDR(sellPricePerKg) }} / kg
              </div>
            </div>
            <div v-if="farm.isOwner" class="rounded-[6px] border border-border bg-canvas p-3">
              <div class="text-subtle">Estimasi Laba*</div>
              <div
                class="mt-1 text-sm font-semibold tabular-nums"
                :class="result.estimatedProfit >= 0 ? 'text-ok' : 'text-danger'"
              >
                {{ formatIDR(result.estimatedProfit) }}
              </div>
              <div class="mt-0.5 text-[11px] text-subtle tabular-nums">
                {{ result.estimatedMarginPct !== null ? `Margin ${formatNumber(result.estimatedMarginPct, 1)}%` : '—' }}
              </div>
            </div>
          </div>

          <p v-if="farm.isOwner" class="text-[11px] text-subtle">
            *Estimasi laba = Omzet ({{ formatIDR(result.estimatedRevenue) }}) − Pakan ({{ formatIDR(result.estimatedTotalCost) }}) − Bibit ({{ formatIDR(result.estimatedSeedCost) }}). Belum termasuk listrik, tenaga kerja, dan obat air.
          </p>
        </section>

        <!-- Phase Breakdown Table (Pelet -1 / -2 / -3) -->
        <section class="card-surface overflow-hidden">
          <div class="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
            <div>
              <h2 class="text-sm font-semibold text-ink">Pembagian Fase Pakan (Realita Lapangan)</h2>
              <p class="text-[11px] text-subtle">
                Sesuaikan porsi ukuran pelet (-1 = 20 kg/sak, -2/-3 = 30 kg/sak).
              </p>
            </div>
            <label class="inline-flex items-center gap-1.5 text-xs text-muted cursor-pointer">
              <input v-model="usePhaseBreakdown" type="checkbox" class="rounded-[4px] border-border accent-[#064E4E]" />
              <span>Tampilkan</span>
            </label>
          </div>

          <div v-if="usePhaseBreakdown" class="overflow-x-auto">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Fase / Ukuran</th>
                  <th class="text-right">Porsi (%)</th>
                  <th class="text-right">Kg</th>
                  <th class="text-right">Sak</th>
                  <th v-if="farm.isOwner" class="text-right">Harga / Sak</th>
                  <th v-if="farm.isOwner" class="text-right">Estimasi Biaya</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(phase, idx) in phases" :key="phase.id">
                  <td class="font-medium text-ink">
                    {{ phase.label }}
                    <div class="text-[11px] text-subtle">{{ phase.sackKg }} kg / sak</div>
                  </td>
                  <td class="text-right">
                    <input
                      v-model.number="phase.sharePct"
                      type="number"
                      min="0"
                      max="100"
                      step="5"
                      class="h-7 w-16 rounded-[5px] border border-border bg-surface px-2 text-right text-xs tabular-nums"
                    />
                  </td>
                  <td class="text-right tabular-nums text-muted">
                    {{ phaseBreakdown.items[idx] ? formatNumber(phaseBreakdown.items[idx]!.kg, 1) : '—' }}
                  </td>
                  <td class="text-right tabular-nums font-semibold text-ink">
                    {{ phaseBreakdown.items[idx] ? `${phaseBreakdown.items[idx]!.sacks} sak` : '—' }}
                  </td>
                  <td v-if="farm.isOwner" class="text-right">
                    <input
                      v-model.number="phase.pricePerSack"
                      type="number"
                      min="0"
                      step="5000"
                      class="h-7 w-24 rounded-[5px] border border-border bg-surface px-2 text-right text-xs tabular-nums"
                    />
                  </td>
                  <td v-if="farm.isOwner" class="text-right tabular-nums font-medium text-brand">
                    {{ phaseBreakdown.items[idx] ? formatIDR(phaseBreakdown.items[idx]!.estimatedCost) : '—' }}
                  </td>
                </tr>
              </tbody>
              <tfoot class="border-t border-border bg-canvas text-xs font-semibold">
                <tr>
                  <td class="px-4 py-2.5 text-ink">Total Rencana</td>
                  <td class="px-4 py-2.5 text-right tabular-nums" :class="phaseBreakdown.shareSum !== 100 ? 'text-warn' : 'text-ink'">
                    {{ phaseBreakdown.shareSum }}%
                  </td>
                  <td class="px-4 py-2.5 text-right tabular-nums text-ink">
                    {{ formatNumber(result.totalFeedKg, 1) }}
                  </td>
                  <td class="px-4 py-2.5 text-right tabular-nums text-ink">
                    {{ phaseBreakdown.totalSacks }} sak
                  </td>
                  <td v-if="farm.isOwner" />
                  <td v-if="farm.isOwner" class="px-4 py-2.5 text-right tabular-nums text-brand">
                    {{ formatIDR(phaseBreakdown.totalCost) }}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
