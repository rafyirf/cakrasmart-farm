<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { LogOut, RefreshCw, Copy, Check } from '@lucide/vue'
import { useAuthStore } from '@/stores/auth'
import { useFarmStore } from '@/stores/farm'
import { useUiStore } from '@/stores/ui'
import { createFarmForOwner } from '@/services/users'
import { isRpcNotDeployedError } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import BrandLogo from '@/components/ui/BrandLogo.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import StateBanner from '@/components/ui/StateBanner.vue'

const router = useRouter()
const auth = useAuthStore()
const farm = useFarmStore()
const ui = useUiStore()

const tab = ref<'create' | 'join'>('create')
const farmName = ref('')
const displayName = ref(auth.displayName === 'Pengguna' ? '' : auth.displayName)
const timezone = ref('Asia/Jakarta')
const creating = ref(false)
const createError = ref('')
const rpcMissing = ref(false)
const copied = ref(false)

async function handleCreateFarm() {
  createError.value = ''
  rpcMissing.value = false

  if (farmName.value.trim().length < 3) {
    createError.value = 'Nama farm minimal 3 karakter.'
    return
  }

  const uid = auth.userId
  if (!uid) {
    createError.value = 'Sesi Anda telah berakhir. Silakan masuk kembali.'
    return
  }

  creating.value = true
  try {
    const res = await createFarmForOwner({
      name: farmName.value,
      timezone: timezone.value,
      displayName: displayName.value || undefined,
    })
    await farm.loadMemberships(uid)
    farm.selectFarm(res.farm_id)
    ui.pushToast(`Farm "${res.farm_name}" berhasil dibuat. Selamat datang, Owner!`, 'ok')
    router.replace('/dashboard')
  } catch (err) {
    if (isRpcNotDeployedError(err, 'create_farm_for_owner')) {
      rpcMissing.value = true
    } else {
      createError.value = normalizeError(err).message
    }
  } finally {
    creating.value = false
  }
}

async function refreshMembership() {
  const uid = auth.userId
  if (!uid) return
  await farm.loadMemberships(uid)
  if (farm.hasMembership) {
    router.replace('/dashboard')
  }
}

async function copyEmail() {
  if (!auth.userEmail) return
  await navigator.clipboard.writeText(auth.userEmail)
  copied.value = true
  window.setTimeout(() => {
    copied.value = false
  }, 2000)
}

async function handleSignOut() {
  await auth.signOut()
  router.replace('/login')
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
    <div class="card-surface w-full max-w-md p-6">
      <div class="mb-5 flex items-center justify-between gap-2">
        <BrandLogo :size="32" subtitle="Penyiapan Akun Farm" />
        <BaseButton size="sm" variant="ghost" @click="handleSignOut">
          <LogOut :size="14" />
          <span>Keluar</span>
        </BaseButton>
      </div>

      <p class="mb-4 text-xs text-muted">
        Masuk sebagai <strong class="text-ink">{{ auth.userEmail ?? 'pengguna' }}</strong>.
        Pilih buat farm baru sebagai <strong>Owner / CEO</strong> atau tunggu undangan dari Owner farm yang sudah ada.
      </p>

      <!-- Tabs -->
      <div class="mb-5 grid grid-cols-2 gap-1 rounded-[6px] border border-border bg-canvas p-0.5">
        <button
          type="button"
          class="h-8 rounded-[5px] text-xs font-medium cursor-pointer transition-colors"
          :class="
            tab === 'create'
              ? 'bg-surface text-brand border border-border shadow-xs'
              : 'text-muted hover:text-ink border border-transparent'
          "
          @click="tab = 'create'"
        >
          Buat Farm Baru
        </button>
        <button
          type="button"
          class="h-8 rounded-[5px] text-xs font-medium cursor-pointer transition-colors"
          :class="
            tab === 'join'
              ? 'bg-surface text-brand border border-border shadow-xs'
              : 'text-muted hover:text-ink border border-transparent'
          "
          @click="tab = 'join'"
        >
          Gabung Farm Ada
        </button>
      </div>

      <!-- Create Farm (Multi-tenant Owner self-service) -->
      <template v-if="tab === 'create'">
        <StateBanner
          v-if="rpcMissing"
          tone="warn"
          title="Layanan pembuatan farm belum aktif"
          message="Jalankan file supabase/proposed_migrations/202612290003_multi_tenant_onboarding.sql di SQL Editor Supabase sekali saja."
          class="mb-4"
        />

        <StateBanner v-if="createError" tone="danger" :message="createError" class="mb-4" />

        <form class="space-y-3.5" novalidate @submit.prevent="handleCreateFarm">
          <div>
            <label for="onb-farm-name" class="mb-1 block text-xs font-medium text-ink">
              Nama Farm Anda
            </label>
            <input
              id="onb-farm-name"
              v-model="farmName"
              type="text"
              maxlength="100"
              placeholder="Mis. Farm Berkah Lele"
              class="h-9 w-full rounded-[6px] border border-border bg-surface px-3 text-[13px] text-ink placeholder:text-subtle"
            />
          </div>

          <div>
            <label for="onb-display-name" class="mb-1 block text-xs font-medium text-ink">
              Nama Pemilik (opsional)
            </label>
            <input
              id="onb-display-name"
              v-model="displayName"
              type="text"
              maxlength="80"
              placeholder="Nama Anda"
              class="h-9 w-full rounded-[6px] border border-border bg-surface px-3 text-[13px] text-ink placeholder:text-subtle"
            />
          </div>

          <div>
            <label for="onb-tz" class="mb-1 block text-xs font-medium text-ink">
              Zona Waktu Operasional
            </label>
            <select
              id="onb-tz"
              v-model="timezone"
              class="h-9 w-full rounded-[6px] border border-border bg-surface px-2.5 text-xs text-ink"
            >
              <option value="Asia/Jakarta">WIB — Asia/Jakarta</option>
              <option value="Asia/Makassar">WITA — Asia/Makassar</option>
              <option value="Asia/Jayapura">WIT — Asia/Jayapura</option>
            </select>
          </div>

          <BaseButton type="submit" variant="primary" class="w-full" :loading="creating">
            Buat Farm &amp; Mulai
          </BaseButton>
        </form>

        <p class="mt-4 text-[11px] text-subtle">
          Data farm Anda terpisah penuh dari farm lain. Pos pencatatan otomatis, satuan <code>kg</code>, dan Gudang Utama langsung disiapkan.
        </p>
      </template>

      <!-- Join Existing Farm -->
      <template v-else>
        <StateBanner
          v-if="farm.error"
          tone="danger"
          :message="farm.error.message"
          class="mb-4"
        />

        <div class="rounded-[6px] border border-border bg-canvas p-3.5 text-xs space-y-2">
          <p class="text-muted">
            Minta <strong>CEO / Owner</strong> farm tujuan membuka menu <strong>Kelola Pengguna → Tambah Pengguna</strong>, lalu masukkan email Anda:
          </p>
          <div class="flex items-center justify-between gap-2 rounded-[5px] border border-border bg-surface px-2.5 py-1.5">
            <span class="truncate font-mono text-[11px] text-ink select-all">{{ auth.userEmail }}</span>
            <button
              type="button"
              class="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline shrink-0 cursor-pointer"
              @click="copyEmail"
            >
              <Check v-if="copied" :size="12" />
              <Copy v-else :size="12" />
              <span>{{ copied ? 'Disalin' : 'Salin' }}</span>
            </button>
          </div>
        </div>

        <BaseButton
          variant="primary"
          class="mt-4 w-full"
          :loading="farm.loading"
          @click="refreshMembership"
        >
          <RefreshCw :size="14" />
          <span>Periksa Akses Saya</span>
        </BaseButton>
      </template>
    </div>
  </div>
</template>
