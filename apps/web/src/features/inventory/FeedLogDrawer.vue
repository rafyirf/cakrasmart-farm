<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { generateIdempotencyKey, postFeeding, type InventoryRefOption } from '@/services/inventory'
import { normalizeError } from '@/services/errors'
import BaseDrawer from '@/components/ui/BaseDrawer.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import StateBanner from '@/components/ui/StateBanner.vue'

const props = defineProps<{
  open: boolean
  farmId: string
  activeCyclePonds: InventoryRefOption[]
  items: InventoryRefOption[]
  locations: InventoryRefOption[]
}>()

const emit = defineEmits<{
  close: []
  posted: [message: string]
}>()

const cyclePondId = ref('')
const itemId = ref('')
const locationId = ref('')
const qtyKg = ref('5')
const response = ref('normal')
const eventDateTime = ref('')
const idempotencyKey = ref('')
const submitting = ref(false)
const errorMessage = ref('')

const feedItems = computed(() =>
  props.items.filter((i) => !i.kind || i.kind === 'feed'),
)

function nowLocalInput(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    errorMessage.value = ''
    idempotencyKey.value = generateIdempotencyKey('feed')
    eventDateTime.value = nowLocalInput()
    if (props.activeCyclePonds[0] && !cyclePondId.value) cyclePondId.value = props.activeCyclePonds[0].id
    if (feedItems.value[0] && !itemId.value) itemId.value = feedItems.value[0].id
    if (props.locations[0] && !locationId.value) locationId.value = props.locations[0].id
  },
  { immediate: true },
)

async function handleSubmit() {
  errorMessage.value = ''
  if (!cyclePondId.value || !itemId.value || !locationId.value) {
    errorMessage.value = 'Pilih kolam siklus aktif, SKU pakan, dan lokasi gudang.'
    return
  }
  const qty = Number(qtyKg.value)
  if (!Number.isFinite(qty) || qty <= 0) {
    errorMessage.value = 'Jumlah pakan (kg) harus lebih dari 0.'
    return
  }

  submitting.value = true
  try {
    const res = await postFeeding({
      farmId: props.farmId,
      cyclePondId: cyclePondId.value,
      itemId: itemId.value,
      locationId: locationId.value,
      qtyKg: qty,
      eventAt: eventDateTime.value ? new Date(eventDateTime.value).toISOString() : new Date().toISOString(),
      idempotencyKey: idempotencyKey.value,
      response: response.value,
    })
    emit(
      'posted',
      res.duplicate
        ? 'Transaksi pakan duplikat terdeteksi — tidak dicatat ganda.'
        : `Pemberian pakan diposting via RPC post_feeding. Sisa stok: ${res.qty_remaining ?? '—'} kg.`,
    )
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
    title="Catat Pemberian Pakan"
    subtitle="Memanggil RPC aktif post_feeding: potong stok gudang & catat WIP siklus."
    @close="emit('close')"
  >
    <StateBanner
      v-if="activeCyclePonds.length === 0"
      tone="warn"
      title="Belum ada siklus aktif"
      message="Pemberian pakan membutuhkan kolam yang terhubung ke siklus berstatus 'active' atau 'harvesting'."
      class="mb-4"
    />

    <StateBanner v-if="errorMessage" tone="danger" :message="errorMessage" class="mb-4" />

    <form id="feed-log-form" class="space-y-3" novalidate @submit.prevent="handleSubmit">
      <div>
        <label class="mb-1 block text-xs font-medium text-ink">Siklus · Kolam Aktif</label>
        <select v-model="cyclePondId" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
          <option v-if="activeCyclePonds.length === 0" value="">Tidak ada siklus aktif</option>
          <option v-for="cp in activeCyclePonds" :key="cp.id" :value="cp.id">{{ cp.label }}</option>
        </select>
      </div>

      <div>
        <label class="mb-1 block text-xs font-medium text-ink">SKU Pakan (satuan dasar kg)</label>
        <select v-model="itemId" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
          <option v-if="feedItems.length === 0" value="">Belum ada SKU pakan</option>
          <option v-for="i in feedItems" :key="i.id" :value="i.id">{{ i.label }}</option>
        </select>
      </div>

      <div>
        <label class="mb-1 block text-xs font-medium text-ink">Lokasi Gudang</label>
        <select v-model="locationId" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
          <option v-if="locations.length === 0" value="">Belum ada lokasi gudang</option>
          <option v-for="l in locations" :key="l.id" :value="l.id">{{ l.label }}</option>
        </select>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Jumlah Pakan (kg)</label>
          <input v-model="qtyKg" type="number" step="0.01" min="0.01" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Respons Makan</label>
          <select v-model="response" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
            <option value="lahap">Lahap</option>
            <option value="normal">Normal</option>
            <option value="kurang">Kurang</option>
            <option value="tidak_makan">Tidak makan</option>
          </select>
        </div>
      </div>

      <div>
        <label class="mb-1 block text-xs font-medium text-ink">Waktu Pemberian</label>
        <input v-model="eventDateTime" type="datetime-local" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
      </div>
    </form>

    <template #footer>
      <div class="flex justify-end gap-2">
        <BaseButton size="sm" variant="secondary" :disabled="submitting" @click="emit('close')">
          Batal
        </BaseButton>
        <BaseButton
          size="sm"
          variant="primary"
          type="submit"
          form="feed-log-form"
          :loading="submitting"
          :disabled="activeCyclePonds.length === 0"
        >
          Posting Pakan
        </BaseButton>
      </div>
    </template>
  </BaseDrawer>
</template>
