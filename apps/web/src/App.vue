<script setup lang="ts">
import { watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { sanitizeRedirectPath } from '@/router'
import ToastHost from '@/components/ui/ToastHost.vue'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

// Redirect out of protected routes immediately if session ends or token invalidates
watch(
  () => [auth.initialized, auth.isAuthenticated] as const,
  ([ready, authed]) => {
    if (!ready) return
    if (!authed && route.meta.requiresAuth) {
      router.replace({ name: 'login', query: { next: sanitizeRedirectPath(route.fullPath) } })
    }
  },
)
</script>

<template>
  <RouterView />
  <ToastHost />
</template>
