<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RotateCw, UserPlus, Users } from '@lucide/vue'
import {
  addFarmMemberByEmail,
  listFarmMembersAdmin,
  roleDisplayLabel,
  updateFarmMember,
  type ManagedMemberRow,
} from '@/services/users'
import { isRpcNotDeployedError } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import { useAuthStore } from '@/stores/auth'
import { useFarmStore } from '@/stores/farm'
import { useUiStore } from '@/stores/ui'
import { formatDateOnly } from '@/composables/useFormatting'
import type { FarmRole } from '@/types/database'
import type { AppError } from '@/types/domain'
import StatusChip from '@/components/ui/StatusChip.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseDrawer from '@/components/ui/BaseDrawer.vue'

const auth = useAuthStore()
const farm = useFarmStore()
const ui = useUiStore()

const loading = ref(false)
const rpcMissing = ref(false)
const error = ref<AppError | null>(null)
const members = ref<ManagedMemberRow[]>([])

const drawerOpen = ref(false)
const newEmail = ref('')
const newName = ref('')
const newRole = ref<FarmRole>('operator')
const submitting = ref(false)
const formError = ref('')

async function loadMembers() {
  const farmId = farm.currentFarmId
  if (!farmId) return
  loading.value = true
  error.value = null
  rpcMissing.value = false
  try {
    members.value = await listFarmMembersAdmin(farmId)
  } catch (err) {
    if (isRpcNotDeployedError(err, 'list_farm_members_admin')) {
      rpcMissing.value = true
    } else {
      error.value = normalizeError(err)
    }
  } finally {
    loading.value = false
  }
}

function openAdd() {
  formError.value = ''
  newEmail.value = ''
  newName.value = ''
  newRole.value = 'operator'
  drawerOpen.value = true
}

async function handleAddMember() {
  if (!farm.currentFarmId) return
  formError.value = ''
  if (!newEmail.value.trim() || !newEmail.value.includes('@')) {
    formError.value = 'Masukkan alamat email yang valid.'
    return
  }

  submitting.value = true
  try {
    await addFarmMemberByEmail({
      farmId: farm.currentFarmId,
      email: newEmail.value,
      role: newRole.value,
      displayName: newName.value,
    })
    ui.pushToast(`Pengguna berhasil ditambahkan sebagai ${roleDisplayLabel(newRole.value)}.`, 'ok')
    drawerOpen.value = false
    await loadMembers()
  } catch (err) {
    if (isRpcNotDeployedError(err, 'add_farm_member_by_email')) {
      formError.value = 'Layanan kelola pengguna belum aktif di database.'
    } else {
      formError.value = normalizeError(err).message
    }
  } finally {
    submitting.value = false
  }
}

async function handleRoleChange(member: ManagedMemberRow, nextRole: FarmRole) {
  if (!farm.currentFarmId || member.role === nextRole) return
  try {
    await updateFarmMember({
      farmId: farm.currentFarmId,
      memberId: member.member_id,
      role: nextRole,
      active: member.active,
    })
    ui.pushToast(`Peran ${member.display_name} diubah menjadi ${roleDisplayLabel(nextRole)}.`, 'ok')
    await loadMembers()
  } catch (err) {
    ui.pushToast(normalizeError(err).message, 'danger')
  }
}

async function handleToggleActive(member: ManagedMemberRow) {
  if (!farm.currentFarmId) return
  try {
    await updateFarmMember({
      farmId: farm.currentFarmId,
      memberId: member.member_id,
      role: member.role,
      active: !member.active,
    })
    ui.pushToast(
      !member.active ? `Akses ${member.display_name} diaktifkan.` : `Akses ${member.display_name} dinonaktifkan.`,
      'ok',
    )
    await loadMembers()
  } catch (err) {
    ui.pushToast(normalizeError(err).message, 'danger')
  }
}

watch(() => farm.currentFarmId, loadMembers)
onMounted(loadMembers)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold tracking-tight text-ink">Kelola Pengguna</h1>
        <p class="mt-0.5 text-xs text-muted">
          Tambahkan pengguna dengan email terverifikasi dan atur peran sebagai <strong>CEO / Owner</strong> atau <strong>Admin / Operator</strong>.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <BaseButton size="sm" :loading="loading" @click="loadMembers">
          <RotateCw :size="13" />
          <span>Muat ulang</span>
        </BaseButton>
        <BaseButton size="sm" variant="primary" @click="openAdd">
          <UserPlus :size="14" />
          <span>Tambah Pengguna</span>
        </BaseButton>
      </div>
    </div>

    <StateBanner
      v-if="rpcMissing"
      tone="warn"
      title="Layanan kelola pengguna belum aktif"
      message="Jalankan file supabase/proposed_migrations/202612290002_user_management_rpcs.sql di SQL Editor Supabase sekali saja."
    />

    <StateBanner v-if="error" tone="danger" :message="error.message" retryable @retry="loadMembers" />

    <div v-if="loading && members.length === 0" class="card-surface p-6 text-xs text-muted">
      Memuat daftar pengguna…
    </div>

    <EmptyState
      v-else-if="members.length === 0"
      :icon="Users"
      title="Belum ada pengguna terdaftar di farm ini"
      description="Minta anggota mendaftar & verifikasi email di halaman Daftar Akun, lalu tambahkan di sini."
    />

    <div v-else class="card-surface overflow-hidden">
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Pengguna</th>
              <th>Email</th>
              <th>Verifikasi</th>
              <th>Peran</th>
              <th>Status</th>
              <th>Bergabung</th>
              <th class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in members" :key="m.member_id">
              <td class="font-medium text-ink">
                {{ m.display_name }}
                <span v-if="m.user_id === auth.userId" class="ml-1 text-[10px] text-subtle">(Anda)</span>
              </td>
              <td class="text-xs text-muted">{{ m.email }}</td>
              <td>
                <StatusChip
                  :tone="m.email_verified ? 'ok' : 'warn'"
                  :label="m.email_verified ? 'Terverifikasi' : 'Belum'"
                />
              </td>
              <td>
                <select
                  :value="m.role"
                  :disabled="m.user_id === auth.userId"
                  class="h-7 rounded-[5px] border border-border bg-surface px-2 text-xs text-ink disabled:bg-canvas disabled:text-muted"
                  @change="handleRoleChange(m, ($event.target as HTMLSelectElement).value as FarmRole)"
                >
                  <option value="owner">CEO / Owner</option>
                  <option value="operator">Admin / Operator</option>
                </select>
              </td>
              <td>
                <StatusChip
                  :tone="m.active ? 'ok' : 'stale'"
                  :label="m.active ? 'Aktif' : 'Nonaktif'"
                />
              </td>
              <td class="text-xs text-muted tabular-nums whitespace-nowrap">
                {{ formatDateOnly(m.created_at) }}
              </td>
              <td class="text-right">
                <BaseButton
                  v-if="m.user_id !== auth.userId"
                  size="sm"
                  variant="ghost"
                  @click="handleToggleActive(m)"
                >
                  {{ m.active ? 'Nonaktifkan' : 'Aktifkan' }}
                </BaseButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <BaseDrawer
      :open="drawerOpen"
      title="Tambah Pengguna Baru"
      subtitle="Pengguna harus sudah mendaftar & memverifikasi email terlebih dahulu."
      @close="drawerOpen = false"
    >
      <StateBanner v-if="formError" tone="danger" :message="formError" class="mb-4" />

      <form id="add-user-form" class="space-y-3.5" novalidate @submit.prevent="handleAddMember">
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Email Pengguna</label>
          <input
            v-model="newEmail"
            type="email"
            placeholder="admin@cakrafarm.id"
            class="h-9 w-full rounded-[6px] border border-border bg-surface px-3 text-xs"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Nama Tampilan (opsional)</label>
          <input
            v-model="newName"
            type="text"
            placeholder="Nama anggota"
            class="h-9 w-full rounded-[6px] border border-border bg-surface px-3 text-xs"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Peran (Role)</label>
          <select
            v-model="newRole"
            class="h-9 w-full rounded-[6px] border border-border bg-surface px-2.5 text-xs"
          >
            <option value="operator">Admin / Operator — operasional harian (tanpa data keuangan)</option>
            <option value="owner">CEO / Owner — akses penuh termasuk keuangan &amp; kelola user</option>
          </select>
        </div>
      </form>

      <template #footer>
        <div class="flex justify-end gap-2">
          <BaseButton size="sm" variant="secondary" :disabled="submitting" @click="drawerOpen = false">
            Batal
          </BaseButton>
          <BaseButton size="sm" variant="primary" type="submit" form="add-user-form" :loading="submitting">
            Tambahkan ke Farm
          </BaseButton>
        </div>
      </template>
    </BaseDrawer>
  </div>
</template>
