<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Eye, EyeOff } from '@lucide/vue'
import { useAuthStore } from '@/stores/auth'
import { useFarmStore } from '@/stores/farm'
import { isSupabaseConfigured } from '@/services/supabase'
import { sanitizeRedirectPath } from '@/router'
import BaseButton from '@/components/ui/BaseButton.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import BrandLogo from '@/components/ui/BrandLogo.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const farm = useFarmStore()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const formError = ref('')

async function handleSubmit() {
  formError.value = ''
  if (!email.value.trim() || !password.value) {
    formError.value = 'Email dan kata sandi wajib diisi.'
    return
  }

  const ok = await auth.signInWithPassword(email.value, password.value)
  if (!ok) {
    formError.value = auth.error?.message ?? 'Gagal masuk. Periksa kredensial Anda.'
    return
  }

  if (!farm.hasMembership) {
    router.replace('/onboarding')
    return
  }

  router.replace(sanitizeRedirectPath(route.query.next))
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
    <div class="card-surface w-full max-w-sm p-6">
      <div class="mb-6">
        <BrandLogo :size="36" subtitle="Cakra Tirta Abadi Farm" />
      </div>

      <StateBanner
        v-if="!isSupabaseConfigured"
        tone="warn"
        title="Layanan belum terhubung"
        message="Hubungi administrator sistem untuk menyelesaikan pengaturan koneksi aplikasi."
        class="mb-4"
      />

      <StateBanner v-if="formError" tone="danger" :message="formError" class="mb-4" />

      <form class="space-y-4" novalidate @submit.prevent="handleSubmit">
        <div>
          <label for="login-email" class="mb-1 block text-xs font-medium text-ink">
            Email
          </label>
          <input
            id="login-email"
            v-model="email"
            type="email"
            autocomplete="email"
            required
            placeholder="nama@cakrafarm.id"
            class="h-9 w-full rounded-[6px] border border-border bg-surface px-3 text-[13px] text-ink placeholder:text-subtle"
          />
        </div>

        <div>
          <label for="login-password" class="mb-1 block text-xs font-medium text-ink">
            Kata sandi
          </label>
          <div class="relative">
            <input
              id="login-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              required
              placeholder="••••••••"
              class="h-9 w-full rounded-[6px] border border-border bg-surface pl-3 pr-9 text-[13px] text-ink placeholder:text-subtle"
            />
            <button
              type="button"
              class="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted hover:text-ink cursor-pointer"
              :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
              @click="showPassword = !showPassword"
            >
              <EyeOff v-if="showPassword" :size="15" :stroke-width="1.75" />
              <Eye v-else :size="15" :stroke-width="1.75" />
            </button>
          </div>
        </div>

        <BaseButton
          type="submit"
          variant="primary"
          class="w-full"
          :loading="auth.loading"
          :disabled="!isSupabaseConfigured"
        >
          Masuk ke Sistem
        </BaseButton>
      </form>

      <p class="mt-5 border-t border-border pt-3 text-[11px] text-subtle">
        Akses internal khusus anggota farm terdaftar. Hubungi pemilik farm jika membutuhkan akun baru.
      </p>
    </div>
  </div>
</template>
