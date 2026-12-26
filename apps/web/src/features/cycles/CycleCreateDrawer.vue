<script setup lang="ts">
import { ref, watch } from 'vue'
import { Plus } from '@lucide/vue'
import {
  createCycleWithPond,
  quickCreateFishType,
  type CycleRefOption,
} from '@/services/cycles'
import { isRpcNotDeployedError } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import BaseDrawer from '@/components/ui/BaseDrawer.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import StateBanner from '@/components/ui/StateBanner.vue'

const props = defineProps<{
  open: boolean
  farmId: string
  fishTypes: CycleRefOption[]
  ponds: CycleRefOption[]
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

const showAddFish = ref(false)
const newFishSpecies = ref('Lele')
const newFishSize = ref('5-7 cm')
const newFishWeight = ref('3')
const savingFish = ref(false)

const submitting = ref(false)
const errorMessage = ref('')
const rpcMissing = ref(false)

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
    if (props.fishTypes[0] && !fishTypeId.value) fishTypeId.value = props.fishTypes[0].id
    if (props.ponds[0] && !pondId.value) pondId.value = props.ponds[0].id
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
    emit('refsChanged')
  } catch (err) {
    errorMessage.value = normalizeError(err).message
  } finally {
    savingFish.value = false
  }
}

async function handleSubmit() {
  errorMessage.value = ''
  rpcMissing.value = false

  if (!code.value.trim() || !fishTypeId.value || !pondId.value) {
    errorMessage.value = 'Kode siklus, jenis ikan, dan kolam wajib dipilih.'
    return
  }

  submitting.value = true
  try {
    await createCycleWithPond({
      farmId: props.farmId,
      code: code.value,
      fishTypeId: fishTypeId.value,
      pondId: pondId.value,
      startAt: new Date(`${startDate.value}T08:00:00+07:00`).toISOString(),
      targetAbwG: Number(targetAbwG.value) || 125,
      targetSr: Number(targetSr.value) || 90,
      targetFcr: Number(targetFcr.value) || 1.2,
    })
    emit('created', 'Siklus aktif berhasil dibuat. Silakan klik Tebar Bibit untuk mengisi populasi.')
    emit('close')
  } catch (err) {
    if (isRpcNotDeployedError(err, 'create_cycle_with_pond')) {
      rpcMissing.value = true
    } else {
      const msg = normalizeError(err).message
      errorMessage.value = msg.includes('cycle_pond_no_overlap')
        ? 'Kolam ini masih memiliki siklus aktif pada rentang waktu tersebut.'
        : msg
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
    subtitle="Hubungkan kolam dengan siklus aktif agar bisa tebar bibit & catat pakan."
    @close="emit('close')"
  >
    <StateBanner
      v-if="rpcMissing"
      tone="warn"
      title="Fitur siklus belum aktif di database"
      message="Jalankan file supabase/proposed_migrations/202612260004_cycles_rpcs.sql di SQL Editor Supabase sekali saja."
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

      <div class="grid grid-cols-3 gap-2.5">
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
