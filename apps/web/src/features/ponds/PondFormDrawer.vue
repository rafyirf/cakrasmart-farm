<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { computePondVolumeLiters, isRpcNotDeployedError, upsertPond } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import { formatLiters } from '@/composables/useFormatting'
import type { PondRow, PondShape, PondStatus } from '@/types/database'
import BaseDrawer from '@/components/ui/BaseDrawer.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import StateBanner from '@/components/ui/StateBanner.vue'

const props = defineProps<{
  open: boolean
  farmId: string
  pond?: PondRow | null
}>()

const emit = defineEmits<{
  close: []
  saved: [result: { id: string; action: string }]
}>()

const code = ref('')
const name = ref('')
const shape = ref<PondShape>('round')
const diameterM = ref<string>('3')
const lengthM = ref<string>('4')
const widthM = ref<string>('2')
const waterDepthM = ref<string>('0.8')
const status = ref<PondStatus>('empty')

const submitting = ref(false)
const errorMessage = ref('')
const rpcMissing = ref(false)

watch(
  () => [props.open, props.pond] as const,
  ([isOpen, existing]) => {
    if (!isOpen) return
    errorMessage.value = ''
    rpcMissing.value = false
    if (existing) {
      code.value = existing.code
      name.value = existing.name
      shape.value = existing.shape
      diameterM.value = existing.diameter_m !== null ? String(existing.diameter_m) : ''
      lengthM.value = existing.length_m !== null ? String(existing.length_m) : ''
      widthM.value = existing.width_m !== null ? String(existing.width_m) : ''
      waterDepthM.value = String(existing.water_depth_m)
      status.value = existing.status
    } else {
      code.value = ''
      name.value = ''
      shape.value = 'round'
      diameterM.value = '3'
      lengthM.value = '4'
      widthM.value = '2'
      waterDepthM.value = '0.8'
      status.value = 'empty'
    }
  },
  { immediate: true },
)

const isEditing = computed(() => Boolean(props.pond))

const previewVolume = computed(() =>
  computePondVolumeLiters({
    shape: shape.value,
    diameter_m: Number(diameterM.value) || null,
    length_m: Number(lengthM.value) || null,
    width_m: Number(widthM.value) || null,
    water_depth_m: Number(waterDepthM.value) || 0,
  }),
)

function parsePositive(raw: string): number | null {
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : null
}

async function handleSubmit() {
  errorMessage.value = ''
  rpcMissing.value = false

  if (!code.value.trim() || !name.value.trim()) {
    errorMessage.value = 'Kode dan nama kolam wajib diisi.'
    return
  }

  const depth = parsePositive(waterDepthM.value)
  if (depth === null) {
    errorMessage.value = 'Tinggi air harus lebih dari 0 meter.'
    return
  }

  let diameter: number | null = null
  let length: number | null = null
  let width: number | null = null

  if (shape.value === 'round') {
    diameter = parsePositive(diameterM.value)
    if (diameter === null) {
      errorMessage.value = 'Diameter kolam bulat harus lebih dari 0 meter.'
      return
    }
  } else {
    length = parsePositive(lengthM.value)
    width = parsePositive(widthM.value)
    if (length === null || width === null) {
      errorMessage.value = 'Panjang dan lebar kolam persegi harus lebih dari 0 meter.'
      return
    }
  }

  submitting.value = true
  try {
    const result = await upsertPond({
      farmId: props.farmId,
      id: props.pond?.id ?? null,
      code: code.value,
      name: name.value,
      shape: shape.value,
      diameterM: diameter,
      lengthM: length,
      widthM: width,
      waterDepthM: depth,
      status: status.value,
    })
    emit('saved', result)
    emit('close')
  } catch (err) {
    if (isRpcNotDeployedError(err, 'upsert_pond')) {
      rpcMissing.value = true
    } else {
      errorMessage.value = normalizeError(err).message
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <BaseDrawer
    :open="open"
    :title="isEditing ? `Edit Kolam ${pond?.code}` : 'Tambah Kolam Baru'"
    subtitle="Disimpan melalui RPC server upsert_pond (audit otomatis, tanpa akses tulis langsung)."
    @close="emit('close')"
  >
    <StateBanner
      v-if="rpcMissing"
      tone="warn"
      title="RPC upsert_pond belum terpasang"
      message="Terapkan draft migrasi inkremental supabase/proposed_migrations/202612260001_phase1_rpcs_draft.sql setelah verifikasi database live selesai."
      class="mb-4"
    />

    <StateBanner v-if="errorMessage" tone="danger" :message="errorMessage" class="mb-4" />

    <form id="pond-form" class="space-y-3.5" novalidate @submit.prevent="handleSubmit">
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label for="pond-code" class="mb-1 block text-xs font-medium text-ink">Kode</label>
          <input
            id="pond-code"
            v-model="code"
            type="text"
            maxlength="24"
            placeholder="K-001"
            class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs uppercase text-ink"
          />
        </div>
        <div>
          <label for="pond-status" class="mb-1 block text-xs font-medium text-ink">Status</label>
          <select
            id="pond-status"
            v-model="status"
            class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs text-ink"
          >
            <option value="empty">Kosong</option>
            <option value="active">Aktif</option>
            <option value="maintenance">Perawatan</option>
            <option value="archived">Arsip</option>
          </select>
        </div>
      </div>

      <div>
        <label for="pond-name" class="mb-1 block text-xs font-medium text-ink">Nama Kolam</label>
        <input
          id="pond-name"
          v-model="name"
          type="text"
          maxlength="80"
          placeholder="Kolam Terpal 01"
          class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs text-ink"
        />
      </div>

      <div>
        <label for="pond-shape" class="mb-1 block text-xs font-medium text-ink">Bentuk Kolam</label>
        <select
          id="pond-shape"
          v-model="shape"
          class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs text-ink"
        >
          <option value="round">Bulat (silinder)</option>
          <option value="rectangular">Persegi / Persegi Panjang</option>
        </select>
      </div>

      <div v-if="shape === 'round'" class="grid grid-cols-2 gap-3">
        <div>
          <label for="pond-diameter" class="mb-1 block text-xs font-medium text-ink">Diameter (m)</label>
          <input
            id="pond-diameter"
            v-model="diameterM"
            type="number"
            step="0.01"
            min="0.1"
            class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums text-ink"
          />
        </div>
        <div>
          <label for="pond-depth" class="mb-1 block text-xs font-medium text-ink">Tinggi Air (m)</label>
          <input
            id="pond-depth"
            v-model="waterDepthM"
            type="number"
            step="0.01"
            min="0.1"
            class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums text-ink"
          />
        </div>
      </div>

      <div v-else class="grid grid-cols-3 gap-2.5">
        <div>
          <label for="pond-length" class="mb-1 block text-xs font-medium text-ink">Panjang (m)</label>
          <input
            id="pond-length"
            v-model="lengthM"
            type="number"
            step="0.01"
            min="0.1"
            class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums text-ink"
          />
        </div>
        <div>
          <label for="pond-width" class="mb-1 block text-xs font-medium text-ink">Lebar (m)</label>
          <input
            id="pond-width"
            v-model="widthM"
            type="number"
            step="0.01"
            min="0.1"
            class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums text-ink"
          />
        </div>
        <div>
          <label for="pond-depth-rect" class="mb-1 block text-xs font-medium text-ink">Tinggi (m)</label>
          <input
            id="pond-depth-rect"
            v-model="waterDepthM"
            type="number"
            step="0.01"
            min="0.1"
            class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums text-ink"
          />
        </div>
      </div>

      <div class="rounded-sm border border-border bg-canvas px-3 py-2.5 text-xs">
        <span class="text-muted">Pratinjau volume air:</span>
        <span class="ml-1.5 font-semibold text-navy tabular-nums">
          {{ formatLiters(previewVolume) }}
        </span>
      </div>
    </form>

    <template #footer>
      <div class="flex justify-end gap-2">
        <BaseButton size="sm" variant="secondary" :disabled="submitting" @click="emit('close')">
          Batal
        </BaseButton>
        <BaseButton size="sm" variant="primary" type="submit" form="pond-form" :loading="submitting">
          {{ isEditing ? 'Simpan Perubahan' : 'Simpan Kolam' }}
        </BaseButton>
      </div>
    </template>
  </BaseDrawer>
</template>
