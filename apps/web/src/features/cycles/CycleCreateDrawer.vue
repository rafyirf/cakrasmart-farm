<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Plus } from '@lucide/vue'
import { biomass as calcBiomass } from '@domain/formulas.mjs'
import {
  createCycleWithPond,
  postStocking,
  quickCreateFishType,
  type CycleRefOption,
} from '@/services/cycles'
import { quickCreateSupplier } from '@/services/inventory'
import { isRpcNotDeployedError } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import { formatIDR, formatNumber } from '@/composables/useFormatting'
import BaseDrawer from '@/components/ui/BaseDrawer.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import StateBanner from '@/components/ui/StateBanner.vue'

const props = defineProps<{
  open: boolean
  farmId: string
  fishTypes: CycleRefOption[]
  ponds: CycleRefOption[]
  suppliers: CycleRefOption[]
}>()

const emit = defineEmits<{
  close: []
  created: [message: string]
  refsChanged: []
}>()

const code = ref('')
const fishTypeId = ref('')
const pondId = ref('')
const startDate = ref('')
const targetAbwG = ref('125')
const targetSr = ref('90')
const targetFcr = ref('1.2')

// Initial stocking fields
const stockCount = ref('1000')
const stockAvgG = ref('3')
const stockPricePerFish = ref('300')
const stockPaymentMode = ref<'cash' | 'credit'>('cash')
const stockSupplierId = ref('')

// Inline quick-create: fish type
const showAddFish = ref(false)
const newFishSpecies = ref('Lele')
const newFishSize = ref('5-7 cm')
const newFishWeight = ref('3')
const savingFish = ref(false)

// Inline quick-create: supplier
const showAddSupplier = ref(false)
const newSupplierName = ref('')
const newSupplierContact = ref('')
const savingSupplier = ref(false)

const submitting = ref(false)
const errorMessage = ref('')
const rpcMissing = ref(false)

const stockBiomassPreview = computed(() =>
  calcBiomass(Math.round(Number(stockCount.value) || 0), Number(stockAvgG.value) || 0),
)

const stockTotalCostPreview = computed(() => {
  const n = Number(stockCount.value)
  const p = Number(stockPricePerFish.value)
  if (!Number.isFinite(n) || n <= 0 || !Number.isFinite(p) || p < 0) return null
  return Math.round(n * p)
})

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    errorMessage.value = ''
    rpcMissing.value = false
    const now = new Date()
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`
    code.value = `CTA-${ym}-${String(Math.floor(1 + Math.random() * 99)).padStart(2, '0')}`
    startDate.value = now.toISOString().slice(0, 10)
    showAddFish.value = props.fishTypes.length === 0
    showAddSupplier.value = false
    if (props.fishTypes[0] && !fishTypeId.value) fishTypeId.value = props.fishTypes[0].id
    if (props.ponds[0] && !pondId.value) pondId.value = props.ponds[0].id
    if (props.suppliers[0] && !stockSupplierId.value) stockSupplierId.value = props.suppliers[0].id
  },
  { immediate: true },
)

watch(
  () => props.fishTypes,
  (list) => {
    if (list[0] && !list.some((f) => f.id === fishTypeId.value)) {
      fishTypeId.value = list[0].id
    }
  },
)

watch(
  () => props.suppliers,
  (list) => {
    if (list[0] && stockSupplierId.value && !list.some((s) => s.id === stockSupplierId.value)) {
      stockSupplierId.value = list[0].id
    }
  },
)

async function handleQuickAddFish() {
  if (!newFishSpecies.value.trim()) {
    errorMessage.value = 'Isi nama spesies ikan terlebih dahulu (mis. Lele).'
    return
  }
  errorMessage.value = ''
  savingFish.value = true
  try {
    const created = await quickCreateFishType({
      farmId: props.farmId,
      species: newFishSpecies.value,
      sizeLabel: newFishSize.value,
      defaultWeightG: Number(newFishWeight.value) || null,
    })
    showAddFish.value = false
    fishTypeId.value = created.id
    if (Number(newFishWeight.value) > 0) {
      stockAvgG.value = newFishWeight.value
    }
    emit('refsChanged')
  } catch (err) {
    errorMessage.value = normalizeError(err).message
  } finally {
    savingFish.value = false
  }
}

async function handleQuickAddSupplier() {
  if (!newSupplierName.value.trim()) {
    errorMessage.value = 'Isi nama supplier bibit terlebih dahulu.'
    return
  }
  errorMessage.value = ''
  savingSupplier.value = true
  try {
    const created = await quickCreateSupplier({
      farmId: props.farmId,
      name: newSupplierName.value,
      contact: newSupplierContact.value,
    })
    newSupplierName.value = ''
    newSupplierContact.value = ''
    showAddSupplier.value = false
    stockSupplierId.value = created.id
    emit('refsChanged')
  } catch (err) {
    if (isRpcNotDeployedError(err, 'upsert_master_supplier')) {
      errorMessage.value = 'Layanan penambahan supplier belum aktif. Hubungi administrator.'
    } else {
      errorMessage.value = normalizeError(err).message
    }
  } finally {
    savingSupplier.value = false
  }
}

async function handleSubmit() {
  errorMessage.value = ''
  rpcMissing.value = false

  if (!code.value.trim() || !fishTypeId.value || !pondId.value) {
    errorMessage.value = 'Kode siklus, jenis ikan, dan kolam wajib dipilih.'
    return
  }

  const count = Math.round(Number(stockCount.value) || 0)
  const bio = stockBiomassPreview.value
  if (count > 0 && (!bio || bio <= 0)) {
    errorMessage.value = 'Bobot awal (g/ekor) harus lebih dari 0 untuk mencatat tebar bibit.'
    return
  }

  const price = Number(stockPricePerFish.value)
  if (count > 0 && (!Number.isFinite(price) || price < 0)) {
    errorMessage.value = 'Harga bibit per ekor tidak valid.'
    return
  }

  const startIso = new Date(`${startDate.value}T08:00:00+07:00`).toISOString()

  submitting.value = true
  let cycleCreated = false
  try {
    const created = await createCycleWithPond({
      farmId: props.farmId,
      code: code.value,
      fishTypeId: fishTypeId.value,
      pondId: pondId.value,
      startAt: startIso,
      targetAbwG: Number(targetAbwG.value) || 125,
      targetSr: Number(targetSr.value) || 90,
      targetFcr: Number(targetFcr.value) || 1.2,
    })
    cycleCreated = true

    if (count > 0 && bio && bio > 0) {
      await postStocking({
        farmId: props.farmId,
        cyclePondId: created.cycle_pond_id,
        count,
        totalBiomassKg: Number(bio.toFixed(6)),
        cost: stockTotalCostPreview.value ?? 0,
        paymentMode: stockPaymentMode.value,
        supplierId: stockSupplierId.value || null,
        eventAt: startIso,
      })
      emit('created', `Siklus aktif & tebar ${formatNumber(count, 0)} ekor berhasil dicatat.`)
    } else {
      emit('created', 'Siklus aktif berhasil dibuat. Anda dapat klik Tebar untuk mengisi bibit.')
    }
    emit('close')
  } catch (err) {
    if (isRpcNotDeployedError(err, 'create_cycle_with_pond') || isRpcNotDeployedError(err, 'post_stocking')) {
      rpcMissing.value = true
    } else {
      const msg = normalizeError(err).message
      if (cycleCreated) {
        errorMessage.value = `Siklus berhasil dibuat, tetapi pencatatan tebar bibit gagal: ${msg}. Silakan ulangi lewat tombol "Tebar" di tabel siklus.`
        emit('refsChanged')
      } else {
        errorMessage.value = msg.includes('cycle_pond_no_overlap')
          ? 'Kolam ini masih memiliki siklus aktif pada rentang waktu tersebut.'
          : msg
      }
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <BaseDrawer
    :open="open"
    title="Buat Siklus Budidaya Baru"
    subtitle="Hubungkan kolam dengan siklus aktif sekaligus catat tebar bibit awal."
    @close="emit('close')"
  >
    <StateBanner
      v-if="rpcMissing"
      tone="warn"
      title="Layanan siklus belum aktif"
      message="Hubungi administrator untuk mengaktifkan pembuatan siklus budidaya."
      class="mb-4"
    />

    <StateBanner v-if="errorMessage" tone="danger" :message="errorMessage" class="mb-4" />

    <form id="cycle-create-form" class="space-y-3.5" novalidate @submit.prevent="handleSubmit">
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Kode Siklus</label>
          <input v-model="code" type="text" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs uppercase" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Tanggal Mulai</label>
          <input v-model="startDate" type="date" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
        </div>
      </div>

      <div>
        <div class="mb-1 flex items-center justify-between">
          <label class="text-xs font-medium text-ink">Jenis Ikan / Bibit</label>
          <button
            type="button"
            class="inline-flex items-center gap-0.5 text-[11px] font-medium text-accent hover:underline cursor-pointer"
            @click="showAddFish = !showAddFish"
          >
            <Plus :size="12" />
            <span>{{ showAddFish ? 'Tutup' : 'Tambah jenis baru' }}</span>
          </button>
        </div>

        <select v-model="fishTypeId" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
          <option v-if="fishTypes.length === 0" value="">Belum ada jenis ikan</option>
          <option v-for="f in fishTypes" :key="f.id" :value="f.id">{{ f.label }}</option>
        </select>

        <div v-if="showAddFish" class="mt-2 rounded-sm border border-border bg-canvas p-2.5 space-y-2">
          <div class="grid grid-cols-3 gap-2">
            <input v-model="newFishSpecies" type="text" placeholder="Spesies (Lele)" class="h-8 rounded-sm border border-border bg-surface px-2 text-xs" />
            <input v-model="newFishSize" type="text" placeholder="Ukuran (5-7 cm)" class="h-8 rounded-sm border border-border bg-surface px-2 text-xs" />
            <input v-model="newFishWeight" type="number" step="0.1" min="0.1" placeholder="g/ekor" title="Bobot awal rata-rata (gram)" class="h-8 rounded-sm border border-border bg-surface px-2 text-xs tabular-nums" />
          </div>
          <div class="flex justify-end">
            <BaseButton size="sm" variant="primary" :loading="savingFish" @click="handleQuickAddFish">
              Simpan Jenis Ikan
            </BaseButton>
          </div>
        </div>
      </div>

      <div>
        <label class="mb-1 block text-xs font-medium text-ink">Pilih Kolam</label>
        <select v-model="pondId" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
          <option v-if="ponds.length === 0" value="">Belum ada kolam</option>
          <option v-for="p in ponds" :key="p.id" :value="p.id">{{ p.label }}</option>
        </select>
      </div>

      <!-- Data Tebar Bibit Awal -->
      <div class="border-t border-border pt-3.5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-semibold text-navy">Tebar Bibit Awal</h3>
          <span class="text-[10px] text-muted">Isi 0 jika belum tebar</span>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Jumlah Bibit (ekor)</label>
            <input v-model="stockCount" type="number" min="0" step="1" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Bobot Awal (g/ekor)</label>
            <input v-model="stockAvgG" type="number" min="0.1" step="0.1" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
        </div>

        <div>
          <div class="mb-1 flex items-center justify-between gap-2">
            <label class="text-xs font-medium text-ink">Supplier Bibit (opsional)</label>
            <button
              type="button"
              class="inline-flex items-center gap-0.5 text-[11px] font-medium text-accent hover:underline cursor-pointer"
              @click="showAddSupplier = !showAddSupplier"
            >
              <Plus :size="12" />
              <span>{{ showAddSupplier ? 'Tutup' : 'Tambah supplier baru' }}</span>
            </button>
          </div>
          <select v-model="stockSupplierId" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
            <option value="">— Tanpa supplier —</option>
            <option v-for="s in suppliers" :key="s.id" :value="s.id">{{ s.label }}</option>
          </select>

          <div v-if="showAddSupplier" class="mt-2 rounded-sm border border-border bg-canvas p-2.5 space-y-2">
            <input
              v-model="newSupplierName"
              type="text"
              placeholder="Nama supplier bibit"
              class="h-8 w-full rounded-sm border border-border bg-surface px-2.5 text-xs"
            />
            <div class="flex gap-2">
              <input
                v-model="newSupplierContact"
                type="text"
                placeholder="No. HP / kontak (opsional)"
                class="h-8 flex-1 rounded-sm border border-border bg-surface px-2.5 text-xs"
              />
              <BaseButton size="sm" variant="primary" :loading="savingSupplier" @click="handleQuickAddSupplier">
                Simpan
              </BaseButton>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Harga Bibit / Ekor (Rp)</label>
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

        <div class="rounded-sm border border-border bg-canvas px-3 py-2.5 text-xs space-y-1">
          <div class="flex justify-between gap-2">
            <span class="text-muted">Biomassa awal (otomatis)</span>
            <span class="font-medium text-ink tabular-nums">
              {{ stockBiomassPreview ? `${formatNumber(stockBiomassPreview, 2)} kg` : '—' }}
            </span>
          </div>
          <div class="flex justify-between gap-2 pt-1 border-t border-border">
            <span class="font-medium text-ink">Jumlah Total Bibit (otomatis)</span>
            <span class="text-sm font-semibold text-navy tabular-nums">
              {{ formatIDR(stockTotalCostPreview) }}
            </span>
          </div>
        </div>
      </div>

      <div class="border-t border-border pt-3.5 grid grid-cols-3 gap-2.5">
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Target Bobot (g)</label>
          <input v-model="targetAbwG" type="number" step="1" min="1" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Target SR (%)</label>
          <input v-model="targetSr" type="number" step="1" min="1" max="100" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Target FCR</label>
          <input v-model="targetFcr" type="number" step="0.05" min="0.1" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
        </div>
      </div>
    </form>

    <template #footer>
      <div class="flex justify-end gap-2">
        <BaseButton size="sm" variant="secondary" :disabled="submitting" @click="emit('close')">Batal</BaseButton>
        <BaseButton size="sm" variant="primary" type="submit" form="cycle-create-form" :loading="submitting">
          Aktifkan Siklus
        </BaseButton>
      </div>
    </template>
  </BaseDrawer>
</template>
