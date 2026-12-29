<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Eye, EyeOff, MailCheck } from '@lucide/vue'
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

const mode = ref<'login' | 'register'>('login')
const fullName = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)
const formError = ref('')
const verificationSentEmail = ref('')
const resendSuccess = ref(false)

function switchMode(next: 'login' | 'register') {
  mode.value = next
  formError.value = ''
  resendSuccess.value = false
}

async function handleSubmit() {
  formError.value = ''
  resendSuccess.value = false

  if (!email.value.trim() || !password.value) {
    formError.value = 'Email dan kata sandi wajib diisi.'
    return
  }

  if (mode.value === 'login') {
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
    return
  }

  // Register mode
  if (!fullName.value.trim()) {
    formError.value = 'Nama lengkap wajib diisi.'
    return
  }
  if (password.value.length < 8) {
    formError.value = 'Kata sandi minimal 8 karakter.'
    return
  }
  if (password.value !== confirmPassword.value) {
    formError.value = 'Konfirmasi kata sandi tidak sama.'
    return
  }

  const res = await auth.signUpWithEmail(email.value, password.value, fullName.value)
  if (!res.ok) {
    formError.value = auth.error?.message ?? 'Gagal mendaftarkan akun.'
    return
  }

  if (res.needsVerification) {
    verificationSentEmail.value = email.value.trim()
    password.value = ''
    confirmPassword.value = ''
    return
  }

  router.replace(farm.hasMembership ? sanitizeRedirectPath(route.query.next) : '/onboarding')
}

async function handleResend() {
  const target = verificationSentEmail.value || email.value.trim()
  if (!target) return
  resendSuccess.value = false
  formError.value = ''
  const ok = await auth.resendVerificationEmail(target)
  if (ok) {
    resendSuccess.value = true
  } else {
    formError.value = auth.error?.message ?? 'Gagal mengirim ulang email verifikasi.'
  }
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
    <div class="card-surface w-full max-w-sm p-6">
      <div class="mb-5">
        <BrandLogo :size="36" subtitle="Cakra Tirta Abadi Farm" />
      </div>

      <!-- Mode Switcher -->
      <div class="mb-5 grid grid-cols-2 gap-1 rounded-[6px] border border-border bg-canvas p-0.5">
        <button
          type="button"
          class="h-8 rounded-[5px] text-xs font-medium cursor-pointer transition-colors"
          :class="
            mode === 'login'
              ? 'bg-surface text-brand border border-border shadow-xs'
              : 'text-muted hover:text-ink border border-transparent'
          "
          @click="switchMode('login')"
        >
          Masuk
        </button>
        <button
          type="button"
          class="h-8 rounded-[5px] text-xs font-medium cursor-pointer transition-colors"
          :class="
            mode === 'register'
              ? 'bg-surface text-brand border border-border shadow-xs'
              : 'text-muted hover:text-ink border border-transparent'
          "
          @click="switchMode('register')"
        >
          Daftar Akun
        </button>
      </div>

      <StateBanner
        v-if="!isSupabaseConfigured"
        tone="warn"
        title="Layanan belum terhubung"
        message="Hubungi administrator sistem untuk menyelesaikan pengaturan koneksi aplikasi."
        class="mb-4"
      />

      <!-- Verification sent card -->
      <div
        v-if="verificationSentEmail"
        class="mb-4 rounded-[8px] border border-accent-border bg-accent-soft p-4 text-xs text-brand space-y-2.5"
      >
        <div class="flex items-start gap-2">
          <MailCheck :size="18" :stroke-width="1.75" class="shrink-0 mt-0.5" />
          <div>
            <p class="font-semibold">Cek email untuk verifikasi</p>
            <p class="mt-0.5 opacity-90">
              Kami telah mengirim tautan verifikasi ke
              <strong>{{ verificationSentEmail }}</strong>.
              Klik tautan tersebut, lalu kembali untuk masuk.
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2 pt-1">
          <BaseButton size="sm" variant="secondary" :loading="auth.loading" @click="handleResend">
            Kirim ulang email
          </BaseButton>
          <BaseButton
            size="sm"
            variant="ghost"
            @click="verificationSentEmail = ''; switchMode('login')"
          >
            Kembali ke Masuk
          </BaseButton>
        </div>
        <p v-if="resendSuccess" class="text-[11px] font-medium text-ok">
          Email verifikasi telah dikirim ulang.
        </p>
      </div>

      <StateBanner v-if="formError" tone="danger" :message="formError" class="mb-4" />

      <form v-if="!verificationSentEmail" class="space-y-3.5" novalidate @submit.prevent="handleSubmit">
        <div v-if="mode === 'register'">
          <label for="reg-name" class="mb-1 block text-xs font-medium text-ink">
            Nama Lengkap
          </label>
          <input
            id="reg-name"
            v-model="fullName"
            type="text"
            autocomplete="name"
            required
            placeholder="Nama Anda"
            class="h-9 w-full rounded-[6px] border border-border bg-surface px-3 text-[13px] text-ink placeholder:text-subtle"
          />
        </div>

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
              :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
              required
              :placeholder="mode === 'register' ? 'Minimal 8 karakter' : '••••••••'"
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

        <div v-if="mode === 'register'">
          <label for="reg-confirm" class="mb-1 block text-xs font-medium text-ink">
            Ulangi Kata Sandi
          </label>
          <input
            id="reg-confirm"
            v-model="confirmPassword"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="new-password"
            required
            placeholder="Ulangi kata sandi"
            class="h-9 w-full rounded-[6px] border border-border bg-surface px-3 text-[13px] text-ink placeholder:text-subtle"
          />
        </div>

        <BaseButton
          type="submit"
          variant="primary"
          class="w-full"
          :loading="auth.loading"
          :disabled="!isSupabaseConfigured"
        >
          {{ mode === 'login' ? 'Masuk ke Sistem' : 'Daftar & Verifikasi Email' }}
        </BaseButton>

        <div v-if="mode === 'login' && auth.error?.code === 'AUTH_UNVERIFIED'" class="text-center">
          <button
            type="button"
            class="text-xs font-medium text-accent hover:underline cursor-pointer"
            @click="handleResend"
          >
            Kirim ulang email verifikasi
          </button>
        </div>
      </form>

      <p class="mt-5 border-t border-border pt-3 text-[11px] text-subtle">
        <template v-if="mode === 'register'">
          Setelah verifikasi email, Anda bisa langsung membuat farm sendiri sebagai <strong>CEO / Owner</strong> atau bergabung ke farm yang ada.
        </template>
        <template v-else>
          Platform multi-farm terisolasi — setiap Owner mengelola datanya sendiri secara aman.
        </template>
      </p>
    </div>
  </div>
</template>
