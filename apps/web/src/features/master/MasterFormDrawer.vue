<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  listReferenceOptions,
  MASTER_RPC_BY_SLUG,
  upsertMasterRecord,
  type SelectOption,
} from '@/services/master'
import { isRpcNotDeployedError } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import type { MasterTypeSlug } from '@/types/domain'
import BaseDrawer from '@/components/ui/BaseDrawer.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import StateBanner from '@/components/ui/StateBanner.vue'

const props = defineProps<{
  open: boolean
  farmId: string
  slug: MasterTypeSlug
  title: string
  record?: Record<string, unknown> | null
}>()

const emit = defineEmits<{
  close: []
  saved: [result: { id: string; action: string }]
}>()

const form = reactive<Record<string, unknown>>({})
const units = ref<SelectOption[]>([])
const fishTypes = ref<SelectOption[]>([])
const accounts = ref<SelectOption[]>([])
const loadingRefs = ref(false)
const submitting = ref(false)
const errorMessage = ref('')
const rpcMissing = ref(false)

const isEditing = computed(() => Boolean(props.record?.id))
const rpcName = computed(() => MASTER_RPC_BY_SLUG[props.slug])

const defaultDate = () => new Date().toISOString().slice(0, 10)

async function initForm() {
  errorMessage.value = ''
  rpcMissing.value = false
  for (const k of Object.keys(form)) delete form[k]

  const rec = props.record
  if (rec) {
    Object.assign(form, rec)
  } else {
    form.active = true
    if (props.slug === 'satuan') {
      form.dimension = 'mass'
      form.base_factor = 1
    } else if (props.slug === 'pakan') {
      form.kind = 'feed'
      form.pack_factor = 1
    } else if (props.slug === 'item') {
      form.kind = 'feed'
      form.pack_factor = 1
    } else if (props.slug === 'akun') {
      form.kind = 'expense'
    } else if (props.slug === 'kategori') {
      form.kind = 'expense'
    } else if (props.slug === 'standar') {
      form.version = 1
      form.effective_from = defaultDate()
    }
  }

  loadingRefs.value = true
  try {
    const refs = await listReferenceOptions(props.farmId, props.slug)
    units.value = refs.units
    fishTypes.value = refs.fishTypes
    accounts.value = refs.accounts

    if (!rec) {
      if ((props.slug === 'pakan' || props.slug === 'item') && units.value[0] && !form.base_unit_id) {
        form.base_unit_id = units.value[0].id
      }
      if (props.slug === 'standar' && fishTypes.value[0] && !form.fish_type_id) {
        form.fish_type_id = fishTypes.value[0].id
      }
      if (props.slug === 'kategori' && accounts.value[0] && !form.default_account_id) {
        form.default_account_id = accounts.value[0].id
      }
    }
  } finally {
    loadingRefs.value = false
  }
}

watch(
  () => [props.open, props.slug, props.record] as const,
  ([isOpen]) => {
    if (isOpen) void initForm()
  },
  { immediate: true },
)

async function handleSubmit() {
  errorMessage.value = ''
  rpcMissing.value = false
  submitting.value = true
  try {
    const existingId = typeof props.record?.id === 'string' ? props.record.id : null
    const result = await upsertMasterRecord(props.farmId, props.slug, form, existingId)
    emit('saved', result)
    emit('close')
  } catch (err) {
    if (isRpcNotDeployedError(err, rpcName.value)) {
      rpcMissing.value = true
    } else {
      errorMessage.value = normalizeError(err).message
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <BaseDrawer
    :open="open"
    :title="isEditing ? `Ubah ${title}` : `Tambah ${title}`"
    :subtitle="`Disimpan melalui RPC server ${rpcName} (audit otomatis).`"
    @close="emit('close')"
  >
    <StateBanner
      v-if="rpcMissing"
      tone="warn"
      :title="`RPC ${rpcName} belum terpasang`"
      message="Jalankan file supabase/proposed_migrations/202612260002_master_crud_rpcs.sql di SQL Editor Supabase agar form ini bisa menyimpan data."
      class="mb-4"
    />

    <StateBanner v-if="errorMessage" tone="danger" :message="errorMessage" class="mb-4" />

    <form id="master-form" class="space-y-3" novalidate @submit.prevent="handleSubmit">
      <!-- Jenis Ikan -->
      <template v-if="slug === 'ikan'">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Kode</label>
            <input v-model="form.code" type="text" placeholder="LELE-S" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs uppercase" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Spesies</label>
            <input v-model="form.species" type="text" placeholder="Lele" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Label Ukuran</label>
            <input v-model="form.size_label" type="text" placeholder="5–7 cm" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Bobot Awal (g)</label>
            <input v-model="form.default_weight_g" type="number" step="0.1" min="0.1" placeholder="3" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
        </div>
      </template>

      <!-- Satuan -->
      <template v-else-if="slug === 'satuan'">
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Kode Satuan</label>
          <input v-model="form.code" type="text" placeholder="kg" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs lowercase" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Dimensi</label>
            <select v-model="form.dimension" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
              <option value="mass">mass (berat)</option>
              <option value="volume">volume</option>
              <option value="count">count (jumlah)</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Faktor Dasar</label>
            <input v-model="form.base_factor" type="number" step="0.0001" min="0.0001" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
        </div>
      </template>

      <!-- Lokasi Gudang -->
      <template v-else-if="slug === 'lokasi'">
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Kode Lokasi</label>
          <input v-model="form.code" type="text" placeholder="GUDANG-01" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs uppercase" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Nama Lokasi</label>
          <input v-model="form.name" type="text" placeholder="Gudang Utama" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs" />
        </div>
      </template>

      <!-- Pakan & Semua Item -->
      <template v-else-if="slug === 'pakan' || slug === 'item'">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">SKU</label>
            <input v-model="form.sku" type="text" placeholder="SNA-2" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs uppercase" />
          </div>
          <div v-if="slug === 'item'">
            <label class="mb-1 block text-xs font-medium text-ink">Jenis</label>
            <select v-model="form.kind" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
              <option value="feed">feed (Pakan)</option>
              <option value="seed">seed (Bibit)</option>
              <option value="treatment">treatment</option>
              <option value="supply">supply</option>
            </select>
          </div>
          <div v-else>
            <label class="mb-1 block text-xs font-medium text-ink">Jenis</label>
            <input value="feed (Pakan)" disabled class="h-9 w-full rounded-sm border border-border bg-canvas px-2.5 text-xs text-muted" />
          </div>
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Nama Item</label>
          <input v-model="form.name" type="text" placeholder="SNA -2" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Satuan Dasar</label>
            <select v-model="form.base_unit_id" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
              <option v-if="units.length === 0" value="">Belum ada satuan</option>
              <option v-for="u in units" :key="u.id" :value="u.id">{{ u.label }}</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Isi Kemasan</label>
            <input v-model="form.pack_factor" type="number" step="0.01" min="0.01" placeholder="30" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
        </div>
        <p v-if="!loadingRefs && units.length === 0" class="text-[11px] text-warn">
          Tambahkan data di tab <strong>Satuan</strong> (mis. <code>kg</code>) terlebih dahulu.
        </p>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Protein (%)</label>
            <input v-model="form.protein_pct" type="number" step="0.1" min="0" max="100" placeholder="32" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Harga Referensi (IDR)</label>
            <input v-model="form.reference_price" type="number" step="100" min="0" placeholder="420500" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
        </div>
      </template>

      <!-- Supplier & Pelanggan -->
      <template v-else-if="slug === 'supplier' || slug === 'pelanggan'">
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Kode</label>
          <input v-model="form.code" type="text" placeholder="SUP-001" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs uppercase" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Nama</label>
          <input v-model="form.name" type="text" placeholder="Toko Pakan Jaya" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Kontak (opsional)</label>
          <input v-model="form.contact" type="text" placeholder="0812..." class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Alamat (opsional)</label>
          <textarea
            :value="String(form.address ?? '')"
            rows="2"
            class="w-full rounded-sm border border-border bg-surface px-2.5 py-2 text-xs"
            @input="form.address = ($event.target as HTMLTextAreaElement).value"
          />
        </div>
      </template>

      <!-- Akun COA -->
      <template v-else-if="slug === 'akun'">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Kode COA</label>
            <input v-model="form.code" type="text" placeholder="1100" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Jenis Akun</label>
            <select v-model="form.kind" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
              <option value="asset">asset (Aset)</option>
              <option value="liability">liability (Utang)</option>
              <option value="equity">equity (Modal)</option>
              <option value="revenue">revenue (Pendapatan)</option>
              <option value="expense">expense (Beban)</option>
            </select>
          </div>
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Nama Akun</label>
          <input v-model="form.name" type="text" placeholder="Kas" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs" />
        </div>
      </template>

      <!-- Kategori -->
      <template v-else-if="slug === 'kategori'">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Kode</label>
            <input v-model="form.code" type="text" placeholder="PAKAN" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs uppercase" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Jenis</label>
            <select v-model="form.kind" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
              <option value="expense">expense (Beban)</option>
              <option value="revenue">revenue (Pendapatan)</option>
            </select>
          </div>
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Nama Kategori</label>
          <input v-model="form.name" type="text" placeholder="Pembelian Pakan" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Akun Default (COA)</label>
          <select v-model="form.default_account_id" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
            <option v-if="accounts.length === 0" value="">Belum ada akun COA</option>
            <option v-for="a in accounts" :key="a.id" :value="a.id">{{ a.label }}</option>
          </select>
        </div>
        <p v-if="!loadingRefs && accounts.length === 0" class="text-[11px] text-warn">
          Tambahkan data di tab <strong>Akun (COA)</strong> terlebih dahulu.
        </p>
      </template>

      <!-- Standar Budidaya -->
      <template v-else-if="slug === 'standar'">
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Jenis Ikan</label>
          <select v-model="form.fish_type_id" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
            <option v-if="fishTypes.length === 0" value="">Belum ada jenis ikan</option>
            <option v-for="f in fishTypes" :key="f.id" :value="f.id">{{ f.label }}</option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Fase</label>
            <input v-model="form.phase" type="text" placeholder="Pembesaran" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Versi</label>
            <input v-model="form.version" type="number" min="1" step="1" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
        </div>
        <div class="grid grid-cols-3 gap-2.5">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">FR (%)</label>
            <input v-model="form.feeding_rate" type="number" step="0.1" min="0" placeholder="3" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Target FCR</label>
            <input v-model="form.target_fcr" type="number" step="0.05" min="0.1" placeholder="1.2" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Target SR (%)</label>
            <input v-model="form.target_sr" type="number" step="1" min="0" max="100" placeholder="95" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">Berlaku Mulai</label>
          <input v-model="form.effective_from" type="date" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
        </div>
      </template>

      <label v-if="slug !== 'standar'" class="flex items-center gap-2 pt-1 text-xs text-ink cursor-pointer">
        <input v-model="form.active" type="checkbox" class="rounded-sm border-border" />
        <span>Status aktif (dapat digunakan untuk transaksi baru)</span>
      </label>
    </form>

    <template #footer>
      <div class="flex justify-end gap-2">
        <BaseButton size="sm" variant="secondary" :disabled="submitting" @click="emit('close')">
          Batal
        </BaseButton>
        <BaseButton size="sm" variant="primary" type="submit" form="master-form" :loading="submitting">
          {{ isEditing ? 'Simpan Perubahan' : 'Simpan Data' }}
        </BaseButton>
      </div>
    </template>
  </BaseDrawer>
</template>
