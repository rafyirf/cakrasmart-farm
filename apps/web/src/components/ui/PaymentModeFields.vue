<script setup lang="ts">
defineProps<{
  mode: 'cash' | 'credit'
  dueDate: string
  label?: string
}>()

const emit = defineEmits<{
  'update:mode': [value: 'cash' | 'credit']
  'update:dueDate': [value: string]
}>()

function setQuickDue(days: number) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  emit('update:dueDate', d.toISOString().slice(0, 10))
}
</script>

<template>
  <div class="space-y-2.5">
    <div>
      <label class="mb-1 block text-xs font-medium text-ink">{{ label ?? 'Metode Pembayaran' }}</label>
      <div class="grid grid-cols-2 gap-1.5 rounded-[6px] border border-border bg-canvas p-0.5">
        <button
          type="button"
          class="h-8 rounded-[5px] text-xs font-medium transition-colors cursor-pointer"
          :class="
            mode === 'cash'
              ? 'bg-surface text-brand border border-border shadow-xs'
              : 'text-muted hover:text-ink border border-transparent'
          "
          @click="emit('update:mode', 'cash')"
        >
          Tunai
        </button>
        <button
          type="button"
          class="h-8 rounded-[5px] text-xs font-medium transition-colors cursor-pointer"
          :class="
            mode === 'credit'
              ? 'bg-surface text-brand border border-border shadow-xs'
              : 'text-muted hover:text-ink border border-transparent'
          "
          @click="emit('update:mode', 'credit')"
        >
          Tempo (Utang)
        </button>
      </div>
    </div>

    <div v-if="mode === 'credit'" class="space-y-1.5">
      <div class="flex items-center justify-between gap-2">
        <label class="text-xs font-medium text-ink">Jatuh Tempo</label>
        <div class="flex items-center gap-1">
          <button
            v-for="d in [7, 14, 30]"
            :key="d"
            type="button"
            class="rounded-[5px] border border-border bg-canvas px-1.5 py-0.5 text-[10px] font-medium text-muted hover:text-brand hover:border-accent-border cursor-pointer"
            @click="setQuickDue(d)"
          >
            +{{ d }}h
          </button>
        </div>
      </div>
      <input
        :value="dueDate"
        type="date"
        class="h-9 w-full rounded-[6px] border border-border bg-surface px-2.5 text-xs tabular-nums"
        @input="emit('update:dueDate', ($event.target as HTMLInputElement).value)"
      />
    </div>
  </div>
</template>
