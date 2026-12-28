<script setup lang="ts">
import { ref, watch } from 'vue'
import { postExpense } from '@/services/finance'
import { isRpcNotDeployedError } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import BaseDrawer from '@/components/ui/BaseDrawer.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import PaymentModeFields from '@/components/ui/PaymentModeFields.vue'

const props = defineProps<{
  open: boolean
  farmId: string
  activeCyclePonds?: Array<{ id: string; label: string }>
}>()

const emit = defineEmits<{
  close: []
  saved: [message: string]
}>()

const description = ref('')
const amount = ref('')
const paymentMode = ref<'cash' | 'credit'>('cash')
const partyName = ref('')
const dueDate = ref('')
const cyclePondId = ref('')
const eventDateTime = ref('')

const submitting = ref(false)
const errorMessage = ref('')
const rpcMissing = ref(false)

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
    rpcMissing.value = false
    description.value = ''
    amount.value = ''
    partyName.value = ''
    dueDate.value = ''
    cyclePondId.value = ''
    paymentMode.value = 'cash'
    eventDateTime.value = nowLocalInput()
  },
  { immediate: true },
)

async function handleSubmit() {
  errorMessage.value = ''
  rpcMissing.value = false

  const val = Number(amount.value)
  if (!description.value.trim()) {
    errorMessage.value = 'Isi keterangan transaksi terlebih dahulu (mis. Listrik, Tenaga Kerja, Perawatan).'
    return
  }
  if (!Number.isFinite(val) || val <= 0) {
    errorMessage.value = 'Nominal harus lebih dari Rp0.'
    return
  }
  if (paymentMode.value === 'credit' && !partyName.value.trim()) {
    errorMessage.value = 'Isi nama vendor / pihak penerima untuk transaksi tempo.'
    return
  }

  submitting.value = true
  try {
    await postExpense({
      farmId: props.farmId,
      description: description.value,
      amount: val,
      paymentMode: paymentMode.value,
      partyName: partyName.value || null,
      dueDate: paymentMode.value === 'credit' ? dueDate.value || null : null,
      cyclePondId: cyclePondId.value || null,
      eventAt: eventDateTime.value ? new Date(eventDateTime.value).toISOString() : new Date().toISOString(),
    })
    emit(
      'saved',
      paymentMode.value === 'credit'
        ? 'Transaksi tempo berhasil dicatat dan masuk daftar Utang / Tempo.'
        : 'Pengeluaran tunai berhasil dicatat.',
    )
    emit('close')
  } catch (err) {
    if (isRpcNotDeployedError(err, 'post_expense')) {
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
    title="Catat Transaksi / Pengeluaran"
    subtitle="Catat biaya operasional atau produksi dengan pilihan Tunai atau Tempo."
    @close="emit('close')"
  >
    <StateBanner
      v-if="rpcMissing"
      tone="warn"
      title="Layanan pencatatan transaksi belum aktif"
      message="Hubungi administrator untuk mengaktifkan fitur pencatatan pengeluaran & tempo."
      class="mb-4"
    />

    <StateBanner v-if="errorMessage" tone="danger" :message="errorMessage" class="mb-4" />

    <form id="expense-form" class="space-y-3.5" novalidate @submit.prevent="handleSubmit">
      <div>
        <label class="mb-1 block text-xs font-medium text-ink">Keterangan Transaksi</label>
        <input
          v-model="description"
          type="text"
          placeholder="Mis. Listrik kolam, gaji penjaga, obat air"
          class="h-9 w-full rounded-[6px] border border-border bg-surface px-3 text-xs"
        />
      </div>

      <div>
        <label class="mb-1 block text-xs font-medium text-ink">Nominal (Rp)</label>
        <input
          v-model="amount"
          type="number"
          min="1"
          step="100"
          placeholder="250000"
          class="h-9 w-full rounded-[6px] border border-border bg-surface px-3 text-xs tabular-nums"
        />
      </div>

      <PaymentModeFields
        v-model:mode="paymentMode"
        v-model:due-date="dueDate"
      />

      <div v-if="paymentMode === 'credit'">
        <label class="mb-1 block text-xs font-medium text-ink">Vendor / Pihak Terhutang</label>
        <input
          v-model="partyName"
          type="text"
          placeholder="Mis. PLN, Pak Budi, Toko Tani"
          class="h-9 w-full rounded-[6px] border border-border bg-surface px-3 text-xs"
        />
      </div>

      <div v-if="activeCyclePonds && activeCyclePonds.length > 0">
        <label class="mb-1 block text-xs font-medium text-ink">Alokasi ke Siklus Kolam (opsional)</label>
        <select
          v-model="cyclePondId"
          class="h-9 w-full rounded-[6px] border border-border bg-surface px-2.5 text-xs"
        >
          <option value="">Biaya umum farm</option>
          <option v-for="cp in activeCyclePonds" :key="cp.id" :value="cp.id">{{ cp.label }}</option>
        </select>
      </div>

      <div>
        <label class="mb-1 block text-xs font-medium text-ink">Waktu Transaksi</label>
        <input
          v-model="eventDateTime"
          type="datetime-local"
          class="h-9 w-full rounded-[6px] border border-border bg-surface px-2.5 text-xs tabular-nums"
        />
      </div>
    </form>

    <template #footer>
      <div class="flex justify-end gap-2">
        <BaseButton size="sm" variant="secondary" :disabled="submitting" @click="emit('close')">
          Batal
        </BaseButton>
        <BaseButton size="sm" variant="primary" type="submit" form="expense-form" :loading="submitting">
          Simpan Transaksi
        </BaseButton>
      </div>
    </template>
  </BaseDrawer>
</template>
