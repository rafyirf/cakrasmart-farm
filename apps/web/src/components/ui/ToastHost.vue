<script setup lang="ts">
import { useUiStore } from '@/stores/ui'
import { X, Info, CheckCircle2, AlertTriangle, XCircle } from '@lucide/vue'

const ui = useUiStore()

function iconFor(kind: 'info' | 'ok' | 'warn' | 'danger') {
  switch (kind) {
    case 'ok':
      return CheckCircle2
    case 'warn':
      return AlertTriangle
    case 'danger':
      return XCircle
    default:
      return Info
  }
}

function classFor(kind: 'info' | 'ok' | 'warn' | 'danger') {
  switch (kind) {
    case 'ok':
      return 'border-ok-border bg-ok-soft text-green-950'
    case 'warn':
      return 'border-warn-border bg-warn-soft text-amber-950'
    case 'danger':
      return 'border-danger-border bg-danger-soft text-red-950'
    default:
      return 'border-border bg-surface text-ink'
  }
}
</script>

<template>
  <div
    class="fixed right-4 bottom-20 z-50 flex flex-col gap-2 sm:bottom-4 max-w-sm w-[calc(100%-2rem)] pointer-events-none"
    aria-live="polite"
  >
    <div
      v-for="toast in ui.toasts"
      :key="toast.id"
      class="pointer-events-auto flex items-start justify-between gap-2 rounded-[8px] border px-3.5 py-2.5 text-xs shadow-xs"
      :class="classFor(toast.kind)"
    >
      <div class="flex items-start gap-2 min-w-0">
        <component :is="iconFor(toast.kind)" :size="15" :stroke-width="1.75" class="mt-0.5 shrink-0" />
        <span class="min-w-0">{{ toast.message }}</span>
      </div>
      <button
        type="button"
        class="rounded-[6px] p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
        aria-label="Tutup notifikasi"
        @click="ui.dismissToast(toast.id)"
      >
        <X :size="13" />
      </button>
    </div>
  </div>
</template>
