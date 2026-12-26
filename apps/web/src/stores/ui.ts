import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface ToastItem {
  id: number
  kind: 'info' | 'ok' | 'warn' | 'danger'
  message: string
}

let nextToastId = 1

export const useUiStore = defineStore('ui', () => {
  const sidebarOpenMobile = ref(false)
  const toasts = ref<ToastItem[]>([])

  function pushToast(message: string, kind: ToastItem['kind'] = 'info', durationMs = 4000) {
    const id = nextToastId++
    toasts.value.push({ id, kind, message })
    if (durationMs > 0) {
      window.setTimeout(() => dismissToast(id), durationMs)
    }
  }

  function dismissToast(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  return {
    sidebarOpenMobile,
    toasts,
    pushToast,
    dismissToast,
  }
})
