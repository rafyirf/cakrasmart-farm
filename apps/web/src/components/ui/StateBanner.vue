<script setup lang="ts">
import { computed } from 'vue'
import { AlertTriangle, Info, WifiOff, XCircle } from '@lucide/vue'
import BaseButton from './BaseButton.vue'

const props = withDefaults(
  defineProps<{
    tone?: 'info' | 'warn' | 'danger' | 'offline'
    title?: string
    message: string
    retryable?: boolean
  }>(),
  {
    tone: 'info',
    title: '',
    retryable: false,
  },
)

const emit = defineEmits<{ retry: [] }>()

const classes = computed(() => {
  switch (props.tone) {
    case 'warn':
      return 'bg-warn-soft border-warn-border text-amber-950'
    case 'danger':
      return 'bg-danger-soft border-danger-border text-red-950'
    case 'offline':
      return 'bg-surface-subtle border-border-strong text-ink'
    default:
      return 'bg-accent-soft border-accent-border text-brand'
  }
})

const iconComponent = computed(() => {
  switch (props.tone) {
    case 'warn':
      return AlertTriangle
    case 'danger':
      return XCircle
    case 'offline':
      return WifiOff
    default:
      return Info
  }
})
</script>

<template>
  <div
    class="flex flex-wrap items-start justify-between gap-3 rounded-[8px] border px-4 py-3 text-xs"
    :class="classes"
    role="status"
  >
    <div class="flex items-start gap-2.5 min-w-0 flex-1">
      <component :is="iconComponent" :size="16" :stroke-width="1.75" class="mt-0.5 shrink-0" aria-hidden="true" />
      <div class="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <p v-if="title" class="font-semibold">{{ title }}</p>
        <p :class="title ? 'mt-0.5 opacity-90' : ''">{{ message }}</p>
      </div>
    </div>
    <BaseButton v-if="retryable" size="sm" variant="secondary" @click="emit('retry')">
      Coba lagi
    </BaseButton>
  </div>
</template>
