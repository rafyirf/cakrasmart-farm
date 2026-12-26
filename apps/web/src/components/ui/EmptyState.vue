<script setup lang="ts">
import type { Component } from 'vue'
import { Inbox } from '@lucide/vue'

withDefaults(
  defineProps<{
    title: string
    description?: string
    icon?: Component
  }>(),
  {
    description: '',
  },
)
</script>

<template>
  <div
    class="flex flex-col items-center justify-center rounded-[8px] border border-dashed border-border-strong bg-surface px-6 py-10 text-center"
  >
    <component
      :is="icon ?? Inbox"
      :size="24"
      :stroke-width="1.5"
      class="text-subtle mb-2"
      aria-hidden="true"
    />
    <h3 class="text-sm font-semibold text-ink">{{ title }}</h3>
    <p v-if="description" class="mt-1 max-w-md text-xs text-muted">{{ description }}</p>
    <div v-if="$slots.action" class="mt-4">
      <slot name="action" />
    </div>
  </div>
</template>
