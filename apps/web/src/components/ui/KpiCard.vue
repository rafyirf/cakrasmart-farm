<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{
  label: string
  value: string
  hint?: string
  icon?: Component
  loading?: boolean
  tone?: 'default' | 'ok' | 'warn' | 'danger'
}>()
</script>

<template>
  <div class="card-surface p-4">
    <div class="flex items-center justify-between gap-2">
      <span class="text-xs font-medium text-muted">{{ label }}</span>
      <component
        v-if="icon"
        :is="icon"
        :size="16"
        :stroke-width="1.75"
        class="shrink-0"
        :class="
          tone === 'ok'
            ? 'text-ok'
            : tone === 'warn'
              ? 'text-warn'
              : tone === 'danger'
                ? 'text-danger'
                : 'text-subtle'
        "
        aria-hidden="true"
      />
    </div>
    <div v-if="loading" class="mt-2 h-7 w-20 animate-pulse rounded-[6px] bg-surface-subtle" />
    <div
      v-else
      class="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums leading-none"
      :class="
        tone === 'ok'
          ? 'text-ok'
          : tone === 'warn'
            ? 'text-warn'
            : tone === 'danger'
              ? 'text-danger'
              : 'text-ink'
      "
    >
      {{ value }}
    </div>
    <p v-if="hint" class="mt-2 text-[11px] text-subtle">{{ hint }}</p>
  </div>
</template>
