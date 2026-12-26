<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { abw as calcAbw, biomass as calcBiomass, sizePerKg as calcSize } from '@domain/formulas.mjs'
import {
  postFishTransfer,
  postMortality,
  postSampling,
  postStocking,
  type CyclePondMetricRow,
  type CycleRefOption,
} from '@/services/cycles'
import { normalizeError } from '@/services/errors'
import { formatIDR, formatNumber } from '@/composables/useFormatting'
import BaseDrawer from '@/components/ui/BaseDrawer.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import StateBanner from '@/components/ui/StateBanner.vue'

export type FishActionMode = 'stocking' | 'sampling' | 'mortality' | 'transfer'

const props = defineProps<{
  open: boolean
  farmId: string
  mode: FishActionMode
  target: CyclePondMetricRow | null
  allTargets: CyclePondMetricRow[]
  suppliers: CycleRefOption[]
}>()

const emit = defineEmits<{
  close: []
  saved: [message: string]
}>()

// Stocking
const stockCount = ref('1000')
const stockAvgG = ref('3')
const stockPricePerFish = ref('300')
const stockPaymentMode = ref<'cash' | 'credit'>('cash')
const stockSupplierId = ref('')

// Sampling
const sampleCount = ref('20')
const sampleTotalG = ref('1600')
const sampleNotes = ref('')

// Mortality
const mortalityCount = ref('1')
const mortalityCause = ref('')

// Transfer
const destCyclePondId = ref('')
const transferCount = ref('100')
const transferBiomassKg = ref('8')

const eventDateTime = ref('')
const submitting = ref(false)
const errorMessage = ref('')

function nowLocalInput(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const destOptions = computed(() =>
  props.allTargets.filter((t) => t.cycle_pond_id !== props.target?.cycle_pond_id),
)

watch(
  () => [props.open, props.mode, props.target] as const,
  ([isOpen]) => {
    if (!isOpen) return
    errorMessage.value = ''
    eventDateTime.value = nowLocalInput()
    if (props.suppliers[0] && !stockSupplierId.value) stockSupplierId.value = props.suppliers[0].id
    if (destOptions.value[0]) destCyclePondId.value = destOptions.value[0].cycle_pond_id
  },
  { immediate: true },
)

const title = computed(() => {
  switch (props.mode) {
    case 'stocking':
      return 'Tebar Bibit ke Kolam'
    case 'sampling':
      return 'Sampling Bobot Ikan'
    case 'mortality':
      return 'Catat Kematian (Mortalitas)'
    case 'transfer':
      return 'Sortir / Pindah Kolam'
  }
})

const stockBiomassPreview = computed(() =>
  calcBiomass(Math.round(Number(stockCount.value) || 0), Number(stockAvgG.value) || 0),
)
const stockTotalCostPreview = computed(() => {
  const n = Number(stockCount.value)
  const p = Number(stockPricePerFish.value)
  if (!Number.isFinite(n) || n <= 0 || !Number.isFinite(p) || p < 0) return null
  return Math.round(n * p)
})
const sampleAbwPreview = computed(() =>
  calcAbw(Number(sampleTotalG.value) || 0, Math.round(Number(sampleCount.value) || 0)),
)
const sampleSizePreview = computed(() =>
  sampleAbwPreview.value ? calcSize(sampleAbwPreview.value) : null,
)

async function handleSubmit() {
  if (!props.target) return
  errorMessage.value = ''
  const eventIso = eventDateTime.value ? new Date(eventDateTime.value).toISOString() : new Date().toISOString()

  submitting.value = true
  try {
    if (props.mode === 'stocking') {
      const count = Math.round(Number(stockCount.value))
      const bio = stockBiomassPreview.value
      if (!count || count <= 0 || !bio || bio <= 0) {
        errorMessage.value = 'Jumlah bibit dan bobot rata-rata (g) harus lebih dari 0.'
        return
      }
      await postStocking({
        farmId: props.farmId,
        cyclePondId: props.target.cycle_pond_id,
        count,
        totalBiomassKg: Number(bio.toFixed(6)),
        cost: stockTotalCostPreview.value ?? 0,
        paymentMode: stockPaymentMode.value,
        supplierId: stockSupplierId.value || null,
        eventAt: eventIso,
      })
      emit('saved', `Tebar ${formatNumber(count, 0)} ekor ke ${props.target.pond_code} berhasil dicatat.`)
    } else if (props.mode === 'sampling') {
      const count = Math.round(Number(sampleCount.value))
      const totalG = Number(sampleTotalG.value)
      if (!count || count <= 0 || !totalG || totalG <= 0) {
        errorMessage.value = 'Jumlah sampel dan berat total (gram) harus lebih dari 0.'
        return
      }
      const res = await postSampling({
        farmId: props.farmId,
        cyclePondId: props.target.cycle_pond_id,
        sampleCount: count,
        totalG,
        eventAt: eventIso,
        notes: sampleNotes.value,
      })
      emit('saved', `Sampling tersimpan. ABW terbaru: ${formatNumber(res.abw_g, 2)} g/ekor.`)
    } else if (props.mode === 'mortality') {
      const count = Math.round(Number(mortalityCount.value))
      if (!count || count <= 0) {
        errorMessage.value = 'Jumlah ikan mati harus lebih dari 0.'
        return
      }
      const res = await postMortality({
        farmId: props.farmId,
        cyclePondId: props.target.cycle_pond_id,
        count,
        eventAt: eventIso,
        causeNote: mortalityCause.value,
      })
      emit('saved', `Kematian ${formatNumber(count, 0)} ekor dicatat. Sisa populasi: ${formatNumber(res.remaining_population, 0)} ekor.`)
    } else {
      const count = Math.round(Number(transferCount.value))
      const bio = Number(transferBiomassKg.value)
      if (!destCyclePondId.value || !count || count <= 0 || !bio || bio <= 0) {
        errorMessage.value = 'Pilih kolam tujuan dan isi jumlah serta biomassa (kg) valid.'
        return
      }
      await postFishTransfer({
        farmId: props.farmId,
        sourceCyclePondId: props.target.cycle_pond_id,
        destCyclePondId: destCyclePondId.value,
        count,
        biomassKg: bio,
        eventAt: eventIso,
      })
      emit('saved', `Transfer ${formatNumber(count, 0)} ekor berhasil dicatat tanpa duplikasi populasi.`)
    }
    emit('close')
  } catch (err) {
    errorMessage.value = normalizeError(err).message
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <BaseDrawer
    :open="open"
    :title="title"
    :subtitle="target ? `${target.cycle_code} · ${target.pond_code} (${target.pond_name}) · Populasi: ${formatNumber(target.current_population, 0)} ekor` : ''"
    @close="emit('close')"
  >
    <StateBanner v-if="errorMessage" tone="danger" :message="errorMessage" class="mb-4" />

    <form id="fish-action-form" class="space-y-3.5" novalidate @submit.prevent="handleSubmit">
      <!-- STOCKING -->
      <template v-if="mode === 'stocking'">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Jumlah Bibit (ekor)</label>
            <input v-model="stockCount" type="number" min="1" step="1" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Bobot Awal (g / ekor)</label>
            <input v-model="stockAvgG" type="number" min="0.1" step="0.1" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Harga / Ekor (Rp)</label>
            <input v-model="stockPricePerFish" type="number" min="0" step="10" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Cara Bayar</label>
            <select v-model="stockPaymentMode" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
              <option value="cash">Tunai / Cash</option>
              <option value="credit">Tempo / Utang</option>
            </select>
          </div>
        </div>
        <div v-if="suppliers.length > 0">
          <label class="mb-1 block text-xs font-medium text-ink">Supplier Bibit (opsional)</label>
          <select v-model="stockSupplierId" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
            <option value="">— Tanpa supplier —</option>
            <option v-for="s in suppliers" :key="s.id" :value="s.id">{{ s.label }}</option>
          </select>
        </div>
        <div class="rounded-sm border border-border bg-canvas px-3 py-2.5 text-xs space-y-1">
          <div class="flex justify-between">
            <span class="text-muted">Biomassa awal (otomatis)</span>
            <span class="font-medium text-ink tabular-nums">{{ stockBiomassPreview ? `${formatNumber(stockBiomassPreview, 2)} kg` : '—' }}</span>
          </div>
          <div class="flex justify-between border-t border-border pt-1">
            <span class="font-medium text-ink">Total Biaya Bibit (otomatis)</span>
            <span class="font-semibold text-navy tabular-nums">{{ formatIDR(stockTotalCostPreview) }}</span>
          </div>
        </div>
      </template>

      <!-- SAMPLING -->
      <template v-else-if="mode === 'sampling'">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Jumlah Sampel (ekor)</label>
            <input v-model="sampleCount" type="number" min="1" step="1" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Total Berat Sampel (gram)</label>
            <input v-model="sampleTotalG" type="number" min="1" step="1" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Catatan (opsional)</label>
          <input v-model="sampleNotes" type="text" placeholder="Sampling pagi, ikan sehat" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs" />
        </div>
        <div class="rounded-sm border border-border bg-canvas px-3 py-2.5 text-xs space-y-1">
          <div class="flex justify-between">
            <span class="text-muted">Rata-rata bobot (ABW)</span>
            <span class="font-semibold text-navy tabular-nums">{{ sampleAbwPreview ? `${formatNumber(sampleAbwPreview, 2)} g/ekor` : '—' }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted">Ukuran (size)</span>
            <span class="tabular-nums text-ink">{{ sampleSizePreview ? `${formatNumber(sampleSizePreview, 1)} ekor/kg` : '—' }}</span>
          </div>
        </div>
      </template>

      <!-- MORTALITY -->
      <template v-else-if="mode === 'mortality'">
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Jumlah Mati (ekor)</label>
          <input v-model="mortalityCount" type="number" min="1" step="1" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Dugaan Penyebab (opsional)</label>
          <input v-model="mortalityCause" type="text" placeholder="Mis. stres adaptasi, suhu turun" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs" />
        </div>
        <p class="text-[11px] text-muted">
          Mortalitas normal otomatis mengurangi populasi tanpa menambah biaya baru (biaya ditanggung ikan yang hidup).
        </p>
      </template>

      <!-- TRANSFER -->
      <template v-else>
        <StateBanner
          v-if="destOptions.length === 0"
          tone="warn"
          message="Perlu minimal 2 kolam siklus aktif untuk melakukan sortir / pindah kolam."
        />
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Kolam Tujuan</label>
          <select v-model="destCyclePondId" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
            <option v-for="d in destOptions" :key="d.cycle_pond_id" :value="d.cycle_pond_id">
              {{ d.cycle_code }} · {{ d.pond_code }} ({{ d.pond_name }})
            </option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Jumlah Pindah (ekor)</label>
            <input v-model="transferCount" type="number" min="1" step="1" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Perkiraan Biomassa (kg)</label>
            <input v-model="transferBiomassKg" type="number" min="0.1" step="0.1" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
        </div>
      </template>

      <div>
        <label class="mb-1 block text-xs font-medium text-ink">Waktu Kejadian</label>
        <input v-model="eventDateTime" type="datetime-local" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
      </div>
    </form>

    <template #footer>
      <div class="flex justify-end gap-2">
        <BaseButton size="sm" variant="secondary" :disabled="submitting" @click="emit('close')">Batal</BaseButton>
        <BaseButton
          size="sm"
          variant="primary"
          type="submit"
          form="fish-action-form"
          :loading="submitting"
          :disabled="mode === 'transfer' && destOptions.length === 0"
        >
          Simpan
        </BaseButton>
      </div>
    </template>
  </BaseDrawer>
</template>
