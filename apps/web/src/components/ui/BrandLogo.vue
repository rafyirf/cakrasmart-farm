<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number
    showWordmark?: boolean
    subtitle?: string
  }>(),
  {
    size: 28,
    showWordmark: true,
    subtitle: 'Cakra Tirta Abadi',
  },
)
</script>

<template>
  <div class="inline-flex items-center gap-2.5 min-w-0 select-none">
    <svg
      :width="size"
      :height="size"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      class="shrink-0"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#064E4E" />
      <circle cx="16" cy="16" r="8.5" stroke="#FFFFFF" stroke-width="2" />
      <path
        d="M11.5 16.5C13 14.5 14.5 14.5 16 16.5C17.5 18.5 19 18.5 20.5 16.5"
        stroke="#5EEAD4"
        stroke-width="2"
        stroke-linecap="round"
      />
      <circle cx="16" cy="10.5" r="1.5" fill="#5EEAD4" />
    </svg>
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
