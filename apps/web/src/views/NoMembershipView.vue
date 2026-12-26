<script setup lang="ts">
import { useRouter } from 'vue-router'
import { ShieldAlert, LogOut, RefreshCw } from '@lucide/vue'
import { useAuthStore } from '@/stores/auth'
import { useFarmStore } from '@/stores/farm'
import BaseButton from '@/components/ui/BaseButton.vue'
import StateBanner from '@/components/ui/StateBanner.vue'

const router = useRouter()
const auth = useAuthStore()
const farm = useFarmStore()

async function refreshMembership() {
  const uid = auth.userId
  if (!uid) return
  await farm.loadMemberships(uid)
  if (farm.hasMembership) {
    router.replace('/dashboard')
  }
}

async function handleSignOut() {
  await auth.signOut()
  router.replace('/login')
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
    <div class="w-full max-w-md rounded-md border border-border bg-surface p-6">
      <div class="mb-3 flex items-center gap-2.5 text-navy">
        <ShieldAlert :size="20" :stroke-width="1.75" />
        <h1 class="text-base font-semibold">Belum Terhubung ke Farm</h1>
      </div>

      <p class="text-[13px] text-muted">
        Akun <span class="font-medium text-ink">{{ auth.userEmail ?? 'pengguna' }}</span> berhasil masuk,
        tetapi belum memiliki keanggotaan aktif pada tabel <code>farm_members</code>.
      </p>

      <StateBanner
        v-if="farm.error"
        tone="danger"
        :message="farm.error.message"
        class="mt-4"
      />

      <div class="mt-4 rounded-sm border border-border bg-canvas px-3 py-2.5 text-xs text-muted">
        Minta pemilik farm atau administrator Supabase untuk mendaftarkan UID akun Anda:
        <div class="mt-1 font-mono text-[11px] text-ink break-all select-all">
          {{ auth.userId }}
        </div>
      </div>

      <div class="mt-5 flex flex-wrap gap-2">
        <BaseButton variant="primary" :loading="farm.loading" @click="refreshMembership">
          <RefreshCw :size="14" />
          <span>Periksa Ulang</span>
        </BaseButton>
        <BaseButton variant="secondary" @click="handleSignOut">
          <LogOut :size="14" />
          <span>Keluar</span>
        </BaseButton>
      </div>
    </div>
  </div>
</template>
