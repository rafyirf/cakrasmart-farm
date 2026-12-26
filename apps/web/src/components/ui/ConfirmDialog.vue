<script setup lang="ts">
import { watch, onUnmounted } from 'vue'
import BaseButton from './BaseButton.vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    message: string
    confirmLabel?: string
    cancelLabel?: string
    tone?: 'primary' | 'danger'
    loading?: boolean
  }>(),
  {
    confirmLabel: 'Konfirmasi',
    cancelLabel: 'Batal',
    tone: 'primary',
    loading: false,
  },
)

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open && !props.loading) {
    emit('cancel')
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) window.addEventListener('keydown', onKeydown)
    else window.removeEventListener('keydown', onKeydown)
  },
  { immediate: true },
)

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      :aria-label="title"
    >
      <div class="fixed inset-0 bg-[#101828]/40" @click="!loading && emit('cancel')" />
      <div class="relative z-10 w-full max-w-md rounded-[8px] border border-border bg-surface p-5 shadow-sm">
        <h2 class="text-[15px] font-semibold text-ink">{{ title }}</h2>
        <p class="mt-2 text-xs leading-relaxed text-muted">{{ message }}</p>
        <div class="mt-5 flex justify-end gap-2">
          <BaseButton size="sm" variant="secondary" :disabled="loading" @click="emit('cancel')">
            {{ cancelLabel }}
          </BaseButton>
          <BaseButton
            size="sm"
            :variant="tone === 'danger' ? 'danger' : 'primary'"
            :loading="loading"
            @click="emit('confirm')"
          >
            {{ confirmLabel }}
          </BaseButton>
        </div>
      </div>
    </div>
  </Teleport>
</template>
