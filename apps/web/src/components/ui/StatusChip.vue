<script setup lang="ts">
import { computed } from 'vue'
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  Clock,
  Info,
} from '@lucide/vue'

const props = withDefaults(
  defineProps<{
    tone?: 'ok' | 'warn' | 'danger' | 'neutral' | 'info' | 'stale'
    label: string
    showIcon?: boolean
  }>(),
  {
    tone: 'neutral',
    showIcon: true,
  },
)

const classes = computed(() => {
  switch (props.tone) {
    case 'ok':
      return 'bg-ok-soft text-ok border-ok-border'
    case 'warn':
      return 'bg-warn-soft text-warn border-warn-border'
    case 'danger':
      return 'bg-danger-soft text-danger border-danger-border'
    case 'info':
      return 'bg-accent-soft text-brand border-accent-border'
    case 'stale':
      return 'bg-surface-subtle text-muted border-border-strong'
    default:
      return 'bg-surface-subtle text-muted border-border'
  }
})

const iconComponent = computed(() => {
  switch (props.tone) {
    case 'ok':
      return CheckCircle2
    case 'warn':
      return AlertTriangle
    case 'danger':
      return XCircle
    case 'info':
      return Info
    case 'stale':
      return Clock
    default:
      return HelpCircle
  }
})
</script>

<template>
  <span
    class="inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[11px] font-medium leading-tight whitespace-nowrap"
    :class="classes"
  >
    <component v-if="showIcon" :is="iconComponent" :size="12" :stroke-width="2" aria-hidden="true" />
    <span>{{ label }}</span>
  </span>
</template>
