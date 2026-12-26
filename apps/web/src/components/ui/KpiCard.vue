<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{
  label: string
  value: string
  hint?: string
  icon?: Component
  loading?: boolean
}>()
</script>

<template>
  <div class="rounded-md border border-border bg-surface px-4 py-3">
    <div class="flex items-center justify-between gap-2">
      <span class="text-xs font-medium text-muted">{{ label }}</span>
      <component
        v-if="icon"
        :is="icon"
        :size="15"
        :stroke-width="1.75"
        class="text-subtle shrink-0"
        aria-hidden="true"
      />
    </div>
    <div v-if="loading" class="mt-2 h-6 w-20 animate-pulse rounded-sm bg-surface-subtle" />
    <div v-else class="mt-1 text-xl font-semibold tracking-tight text-ink tabular-nums">
      {{ value }}
    </div>
    <p v-if="hint" class="mt-1 text-[11px] text-muted">{{ hint }}</p>
  </div>
</template>
