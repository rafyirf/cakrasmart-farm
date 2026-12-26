<script setup lang="ts">
import { watch, onUnmounted } from 'vue'
import { X } from '@lucide/vue'

const props = defineProps<{
  open: boolean
  title: string
  subtitle?: string
}>()

const emit = defineEmits<{ close: [] }>()

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) emit('close')
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      window.addEventListener('keydown', onKeydown)
    } else {
      window.removeEventListener('keydown', onKeydown)
    }
  },
  { immediate: true },
)

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" :aria-label="title">
      <div class="fixed inset-0 bg-[#101828]/40" @click="emit('close')" />
      <aside
        class="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-sm"
      >
        <header class="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div class="min-w-0">
            <h2 class="text-[15px] font-semibold text-ink">{{ title }}</h2>
            <p v-if="subtitle" class="mt-0.5 text-xs text-muted">{{ subtitle }}</p>
          </div>
          <button
            type="button"
            class="rounded-[6px] p-1 text-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
            aria-label="Tutup panel"
            @click="emit('close')"
          >
            <X :size="16" :stroke-width="1.75" />
          </button>
        </header>
        <div class="flex-1 overflow-y-auto px-5 py-4">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="border-t border-border bg-canvas px-5 py-3">
          <slot name="footer" />
        </footer>
      </aside>
    </div>
  </Teleport>
</template>
