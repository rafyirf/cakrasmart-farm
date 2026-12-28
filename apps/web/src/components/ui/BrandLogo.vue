<script setup lang="ts">
import logoUrl from './Cakra_Smart_Farm.svg'

withDefaults(
  defineProps<{
    size?: number
    showWordmark?: boolean
    subtitle?: string
  }>(),
  {
    size: 32,
    showWordmark: true,
    subtitle: 'Cakra Tirta Abadi',
  },
)
</script>

<template>
  <div class="inline-flex items-center gap-2.5 min-w-0 select-none">
    <img
      :src="logoUrl"
      alt="Cakra Smart Farm"
      :width="size"
      :height="size"
      class="shrink-0 object-contain"
    />
    <div v-if="showWordmark" class="min-w-0 leading-tight">
      <div class="truncate text-[13px] font-semibold tracking-tight text-brand">
        Cakra Smart Farm
      </div>
      <div v-if="subtitle" class="truncate text-[11px] text-subtle">
        {{ subtitle }}
      </div>
    </div>
  </div>
</template>
