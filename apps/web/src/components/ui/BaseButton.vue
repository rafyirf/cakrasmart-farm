<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
    size?: 'sm' | 'md'
    type?: 'button' | 'submit' | 'reset'
    disabled?: boolean
    loading?: boolean
  }>(),
  {
    variant: 'secondary',
    size: 'md',
    type: 'button',
    disabled: false,
    loading: false,
  },
)

const variantClasses = computed(() => {
  switch (props.variant) {
    case 'primary':
      return 'bg-brand text-white border-brand hover:bg-brand-hover disabled:opacity-50'
    case 'danger':
      return 'bg-danger text-white border-danger hover:bg-red-800 disabled:opacity-50'
    case 'ghost':
      return 'bg-transparent text-muted border-transparent hover:bg-surface-subtle hover:text-ink disabled:opacity-50'
    default:
      return 'bg-surface text-ink border-border hover:bg-canvas hover:border-border-strong disabled:opacity-50'
  }
})

const sizeClasses = computed(() =>
  props.size === 'sm' ? 'h-8 px-3 text-xs gap-1.5' : 'h-9 px-4 text-[13px] gap-2',
)
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || loading"
    class="inline-flex items-center justify-center rounded-[6px] border font-medium transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
    :class="[variantClasses, sizeClasses]"
  >
    <span
      v-if="loading"
      class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
      aria-hidden="true"
    />
    <slot />
  </button>
</template>
