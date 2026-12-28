<script setup lang="ts">
import { ref, watch } from 'vue'
import { postPayablePayment, type PayableRow } from '@/services/finance'
import { normalizeError } from '@/services/errors'
import { formatDateOnly, formatIDR } from '@/composables/useFormatting'
import BaseDrawer from '@/components/ui/BaseDrawer.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import StateBanner from '@/components/ui/StateBanner.vue'

const props = defineProps<{
  open: boolean
  farmId: string
  payable: PayableRow | null
}>()

const emit = defineEmits<{
  close: []
  paid: [message: string]
}>()

const payAmount = ref('')
const paymentDate = ref('')
const submitting = ref(false)
const errorMessage = ref('')

watch(
  () => [props.open, props.payable] as const,
  ([isOpen, row]) => {
    if (!isOpen || !row) return
    errorMessage.value = ''
    payAmount.value = String(row.remaining_amount)
    paymentDate.value = new Date().toISOString().slice(0, 10)
  },
  { immediate: true },
)

async function handleSubmit() {
  if (!props.payable) return
  errorMessage.value = ''
  const val = Number(payAmount.value)
  if (!Number.isFinite(val) || val <= 0) {
    errorMessage.value = 'Nominal pembayaran harus lebih dari Rp0.'
    return
  }
  if (val > props.payable.remaining_amount) {
    errorMessage.value = `Nominal melebihi sisa tagihan (${formatIDR(props.payable.remaining_amount)}).`
    return
  }

  submitting.value = true
  try {
    const res = await postPayablePayment({
      farmId: props.farmId,
      payableKind: props.payable.payable_kind,
      payableId: props.payable.payable_id,
      amount: val,
      paymentDate: paymentDate.value || null,
    })
    emit(
      'paid',
      res.status === 'settled'
        ? `Tagihan ${props.payable.code} lunas.`
        : `Pembayaran ${formatIDR(val)} tercatat. Sisa tagihan: ${formatIDR(res.remaining)}.`,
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
    title="Bayar Tagihan Tempo"
    :subtitle="payable ? `${payable.code} · ${payable.party_name}` : ''"
    @close="emit('close')"
  >
    <StateBanner v-if="errorMessage" tone="danger" :message="errorMessage" class="mb-4" />

    <template v-if="payable">
      <div class="mb-4 rounded-[6px] border border-border bg-canvas p-3.5 text-xs space-y-1.5">
        <div class="flex justify-between gap-2">
          <span class="text-muted">Keterangan</span>
          <span class="font-medium text-ink text-right">{{ payable.description }}</span>
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-muted">Jatuh Tempo</span>
          <span class="tabular-nums text-ink">{{ payable.due_date ? formatDateOnly(payable.due_date) : '—' }}</span>
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-muted">Total Tagihan</span>
          <span class="tabular-nums text-ink">{{ formatIDR(payable.amount) }}</span>
        </div>
        <div class="flex justify-between gap-2 border-t border-border pt-1.5">
          <span class="font-medium text-ink">Sisa Belum Dibayar</span>
          <span class="font-semibold text-brand tabular-nums">{{ formatIDR(payable.remaining_amount) }}</span>
        </div>
      </div>

      <form id="pay-form" class="space-y-3.5" novalidate @submit.prevent="handleSubmit">
        <div>
          <div class="mb-1 flex items-center justify-between">
            <label class="text-xs font-medium text-ink">Jumlah Dibayar (Rp)</label>
            <button
              type="button"
              class="text-[11px] font-medium text-accent hover:underline cursor-pointer"
              @click="payAmount = String(payable.remaining_amount)"
            >
              Bayar lunas
            </button>
          </div>
          <input
            v-model="payAmount"
            type="number"
            min="1"
            step="100"
            class="h-9 w-full rounded-[6px] border border-border bg-surface px-3 text-xs tabular-nums"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Tanggal Bayar</label>
          <input
            v-model="paymentDate"
            type="date"
            class="h-9 w-full rounded-[6px] border border-border bg-surface px-2.5 text-xs tabular-nums"
          />
        </div>
      </form>
    </template>

    <template #footer>
      <div class="flex justify-end gap-2">
        <BaseButton size="sm" variant="secondary" :disabled="submitting" @click="emit('close')">
          Batal
        </BaseButton>
        <BaseButton size="sm" variant="primary" type="submit" form="pay-form" :loading="submitting">
          Simpan Pembayaran
        </BaseButton>
      </div>
    </template>
  </BaseDrawer>
</template>
