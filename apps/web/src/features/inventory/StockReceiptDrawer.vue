<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Plus } from '@lucide/vue'
import {
  generateIdempotencyKey,
  postOpeningStock,
  postPurchaseReceipt,
  quickCreateItem,
  quickCreateLocation,
  quickCreateSupplier,
  type InventoryRefOption,
} from '@/services/inventory'
import { isRpcNotDeployedError } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import { formatIDR, formatNumber } from '@/composables/useFormatting'
import BaseDrawer from '@/components/ui/BaseDrawer.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import StateBanner from '@/components/ui/StateBanner.vue'

const props = defineProps<{
  open: boolean
  farmId: string
  mode: 'opening' | 'purchase'
  items: InventoryRefOption[]
  locations: InventoryRefOption[]
  suppliers: InventoryRefOption[]
}>()

const emit = defineEmits<{
  close: []
  posted: [message: string]
  refsChanged: []
}>()

const itemId = ref('')
const locationId = ref('')
const supplierId = ref('')
const inputUnit = ref<'sak' | 'kg'>('sak')
const qty = ref('10')
const pricePerSak = ref('380000')
const freightCost = ref('0')
const paymentMode = ref<'cash' | 'credit'>('cash')
const dueDate = ref('')
const note = ref('')
const eventDateTime = ref('')
const idempotencyKey = ref('')

// Inline quick-create states
const showAddItem = ref(false)
const newItemName = ref('')
const newItemKind = ref<'feed' | 'seed' | 'treatment' | 'supply'>('feed')
const newItemPack = ref('20')
const savingItem = ref(false)

const showAddLocation = ref(false)
const newLocationName = ref('')
const savingLocation = ref(false)

const showAddSupplier = ref(false)
const newSupplierName = ref('')
const newSupplierContact = ref('')
const savingSupplier = ref(false)

const submitting = ref(false)
const errorMessage = ref('')
const rpcMissing = ref(false)

function nowLocalInput(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

watch(
  () => [props.open, props.mode] as const,
  ([isOpen]) => {
    if (!isOpen) return
    errorMessage.value = ''
    rpcMissing.value = false
    showAddItem.value = props.items.length === 0
    showAddLocation.value = props.locations.length === 0
    showAddSupplier.value = props.mode === 'purchase' && props.suppliers.length === 0
    idempotencyKey.value = generateIdempotencyKey(props.mode === 'opening' ? 'open' : 'pur')
    eventDateTime.value = nowLocalInput()
    if (props.items[0] && !itemId.value) itemId.value = props.items[0].id
    if (props.locations[0] && !locationId.value) locationId.value = props.locations[0].id
    if (props.suppliers[0] && !supplierId.value) supplierId.value = props.suppliers[0].id
  },
  { immediate: true },
)

watch(
  () => props.items,
  (list) => {
    if (list[0] && !list.some((i) => i.id === itemId.value)) {
      itemId.value = list[0].id
    }
  },
)

watch(
  () => props.locations,
  (list) => {
    if (list[0] && !list.some((l) => l.id === locationId.value)) {
      locationId.value = list[0].id
    }
  },
)

watch(
  () => props.suppliers,
  (list) => {
    if (list[0] && !list.some((s) => s.id === supplierId.value)) {
      supplierId.value = list[0].id
    }
  },
)

async function handleQuickAddItem() {
  if (!newItemName.value.trim()) {
    errorMessage.value = 'Isi nama item terlebih dahulu (mis. SNA-2 atau PF-800).'
    return
  }
  errorMessage.value = ''
  savingItem.value = true
  try {
    const created = await quickCreateItem({
      farmId: props.farmId,
      name: newItemName.value,
      kind: newItemKind.value,
      packFactor: Number(newItemPack.value) || 1,
    })
    newItemName.value = ''
    showAddItem.value = false
    itemId.value = created.id
    emit('refsChanged')
  } catch (err) {
    if (isRpcNotDeployedError(err, 'upsert_master_item') || isRpcNotDeployedError(err, 'upsert_master_unit')) {
      errorMessage.value = 'Jalankan file supabase/proposed_migrations/202612260002_master_crud_rpcs.sql di SQL Editor Supabase terlebih dahulu.'
    } else {
      errorMessage.value = normalizeError(err).message
    }
  } finally {
    savingItem.value = false
  }
}

async function handleQuickAddLocation() {
  if (!newLocationName.value.trim()) {
    errorMessage.value = 'Isi nama gudang terlebih dahulu (mis. Gudang Utama).'
    return
  }
  errorMessage.value = ''
  savingLocation.value = true
  try {
    const created = await quickCreateLocation({
      farmId: props.farmId,
      name: newLocationName.value,
    })
    newLocationName.value = ''
    showAddLocation.value = false
    locationId.value = created.id
    emit('refsChanged')
  } catch (err) {
    if (isRpcNotDeployedError(err, 'upsert_inventory_location')) {
      errorMessage.value = 'Jalankan file supabase/proposed_migrations/202612260002_master_crud_rpcs.sql di SQL Editor Supabase terlebih dahulu.'
    } else {
      errorMessage.value = normalizeError(err).message
    }
  } finally {
    savingLocation.value = false
  }
}

async function handleQuickAddSupplier() {
  if (!newSupplierName.value.trim()) {
    errorMessage.value = 'Isi nama supplier terlebih dahulu.'
    return
  }
  errorMessage.value = ''
  savingSupplier.value = true
  try {
    const created = await quickCreateSupplier({
      farmId: props.farmId,
      name: newSupplierName.value,
      contact: newSupplierContact.value,
    })
    newSupplierName.value = ''
    newSupplierContact.value = ''
    showAddSupplier.value = false
    supplierId.value = created.id
    emit('refsChanged')
  } catch (err) {
    if (isRpcNotDeployedError(err, 'upsert_master_supplier')) {
      errorMessage.value = 'Jalankan file supabase/proposed_migrations/202612260002_master_crud_rpcs.sql di SQL Editor Supabase terlebih dahulu.'
    } else {
      errorMessage.value = normalizeError(err).message
    }
  } finally {
    savingSupplier.value = false
  }
}

const selectedItem = computed(() => props.items.find((i) => i.id === itemId.value) ?? null)
const packFactor = computed(() => {
  const pf = selectedItem.value?.packFactor ?? 1
  return Number.isFinite(pf) && pf > 0 ? pf : 1
})
const hasPack = computed(() => packFactor.value > 1)

// Auto-suggest sak weight when user adds common pellet grades (-1 -> 20 kg, -2/-3 -> 30 kg)
watch(newItemName, (val) => {
  const trimmed = val.trim()
  if (/(^|[\s-])1$/.test(trimmed)) newItemPack.value = '20'
  else if (/(^|[\s-])[23]$/.test(trimmed)) newItemPack.value = '30'
})

watch(hasPack, (available) => {
  if (!available) inputUnit.value = 'kg'
})

const qtyBaseKg = computed(() => {
  const q = Number(qty.value)
  if (!Number.isFinite(q) || q <= 0) return null
  return inputUnit.value === 'sak' && hasPack.value ? q * packFactor.value : q
})

const qtySakEquiv = computed(() => {
  if (qtyBaseKg.value === null || !hasPack.value) return null
  return qtyBaseKg.value / packFactor.value
})

const unitPricePerKg = computed(() => {
  const p = Number(pricePerSak.value)
  if (!Number.isFinite(p) || p < 0) return null
  return hasPack.value ? p / packFactor.value : p
})

const landedTotalPreview = computed(() => {
  if (qtyBaseKg.value === null || unitPricePerKg.value === null) return null
  const base = qtyBaseKg.value * unitPricePerKg.value
  if (props.mode === 'opening') return Math.round(base * 100) / 100
  const f = Number(freightCost.value) || 0
  if (f < 0) return null
  return Math.round((base + f) * 100) / 100
})

const costPerKgPreview = computed(() => {
  if (landedTotalPreview.value === null || qtyBaseKg.value === null || qtyBaseKg.value <= 0) return null
  return landedTotalPreview.value / qtyBaseKg.value
})

const costPerSakPreview = computed(() => {
  if (costPerKgPreview.value === null || !hasPack.value) return null
  return costPerKgPreview.value * packFactor.value
})

async function handleSubmit() {
  errorMessage.value = ''
  rpcMissing.value = false

  if (!itemId.value || !locationId.value) {
    errorMessage.value = 'Pilih atau tambahkan nama item dan gudang terlebih dahulu.'
    return
  }
  if (qtyBaseKg.value === null || qtyBaseKg.value <= 0) {
    errorMessage.value = 'Kuantitas harus lebih dari 0.'
    return
  }
  const totalAuto = landedTotalPreview.value
  if (totalAuto === null || totalAuto <= 0) {
    errorMessage.value = 'Isi harga yang valid (lebih dari Rp0).'
    return
  }
  const eventIso = eventDateTime.value ? new Date(eventDateTime.value).toISOString() : new Date().toISOString()

  submitting.value = true
  try {
    if (props.mode === 'opening') {
      await postOpeningStock({
        farmId: props.farmId,
        itemId: itemId.value,
        locationId: locationId.value,
        qty: Number(qtyBaseKg.value.toFixed(6)),
        totalValue: Number(totalAuto.toFixed(2)),
        eventAt: eventIso,
        idempotencyKey: idempotencyKey.value,
        note: note.value,
      })
      emit('posted', 'Stok awal berhasil disimpan ke gudang.')
    } else {
      if (!supplierId.value) {
        errorMessage.value = 'Pilih atau tambahkan supplier terlebih dahulu.'
        return
      }
      await postPurchaseReceipt({
        farmId: props.farmId,
        supplierId: supplierId.value,
        itemId: itemId.value,
        locationId: locationId.value,
        qtyBase: Number(qtyBaseKg.value.toFixed(6)),
        unitPrice: Number((unitPricePerKg.value ?? 0).toFixed(6)),
        freightCost: Number(freightCost.value) || 0,
        paymentMode: paymentMode.value,
        eventAt: eventIso,
        dueDate: paymentMode.value === 'credit' && dueDate.value ? dueDate.value : null,
        idempotencyKey: idempotencyKey.value,
      })
      emit('posted', 'Pembelian berhasil disimpan. Stok gudang bertambah.')
    }
    emit('close')
  } catch (err) {
    const rpcName = props.mode === 'opening' ? 'post_opening_stock' : 'post_purchase_receipt'
    if (isRpcNotDeployedError(err, rpcName)) {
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
    :title="mode === 'opening' ? 'Input Stok Awal' : 'Catat Pembelian Stok'"
    :subtitle="
      mode === 'opening'
        ? 'Masukkan stok pakan atau bahan yang sudah ada di gudang.'
        : 'Stok gudang otomatis bertambah. Biaya siklus baru tercatat saat pakan dipakai.'
    "
    @close="emit('close')"
  >
    <StateBanner
      v-if="rpcMissing"
      tone="warn"
      title="Fitur penyimpanan stok belum aktif di database"
      message="Jalankan file supabase/proposed_migrations/202612260003_inventory_rpcs.sql di SQL Editor Supabase sekali saja."
      class="mb-4"
    />

    <StateBanner v-if="errorMessage" tone="danger" :message="errorMessage" class="mb-4" />

    <form id="stock-receipt-form" class="space-y-3.5" novalidate @submit.prevent="handleSubmit">
      <!-- Supplier (purchase mode only) -->
      <div v-if="mode === 'purchase'">
        <div class="mb-1 flex items-center justify-between gap-2">
          <label class="text-xs font-medium text-ink">Supplier</label>
          <button
            type="button"
            class="inline-flex items-center gap-0.5 text-[11px] font-medium text-accent hover:underline cursor-pointer"
            @click="showAddSupplier = !showAddSupplier"
          >
            <Plus :size="12" />
            <span>{{ showAddSupplier ? 'Tutup' : 'Tambah supplier baru' }}</span>
          </button>
        </div>

        <select v-model="supplierId" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
          <option v-if="suppliers.length === 0" value="">Belum ada supplier</option>
          <option v-for="s in suppliers" :key="s.id" :value="s.id">{{ s.label }}</option>
        </select>

        <div v-if="showAddSupplier" class="mt-2 rounded-sm border border-border bg-canvas p-2.5 space-y-2">
          <input
            v-model="newSupplierName"
            type="text"
            placeholder="Nama supplier (mis. Toko Pakan Jaya)"
            class="h-8 w-full rounded-sm border border-border bg-surface px-2.5 text-xs"
          />
          <div class="flex gap-2">
            <input
              v-model="newSupplierContact"
              type="text"
              placeholder="No. HP / kontak (opsional)"
              class="h-8 flex-1 rounded-sm border border-border bg-surface px-2.5 text-xs"
            />
            <BaseButton size="sm" variant="primary" :loading="savingSupplier" @click="handleQuickAddSupplier">
              Simpan
            </BaseButton>
          </div>
        </div>
      </div>

      <!-- Item / SKU with inline quick-add -->
      <div>
        <div class="mb-1 flex items-center justify-between gap-2">
          <label class="text-xs font-medium text-ink">Nama Item / Pakan</label>
          <button
            type="button"
            class="inline-flex items-center gap-0.5 text-[11px] font-medium text-accent hover:underline cursor-pointer"
            @click="showAddItem = !showAddItem"
          >
            <Plus :size="12" />
            <span>{{ showAddItem ? 'Tutup' : 'Tambah item baru' }}</span>
          </button>
        </div>

        <select v-model="itemId" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
          <option v-if="items.length === 0" value="">Belum ada item</option>
          <option v-for="i in items" :key="i.id" :value="i.id">{{ i.label }}</option>
        </select>

        <div v-if="showAddItem" class="mt-2 rounded-sm border border-border bg-canvas p-2.5 space-y-2">
          <input
            v-model="newItemName"
            type="text"
            placeholder="Nama item (mis. SNA-2, PF-800, Probiotik)"
            class="h-8 w-full rounded-sm border border-border bg-surface px-2.5 text-xs"
          />
          <div class="flex gap-2">
            <select v-model="newItemKind" class="h-8 flex-1 rounded-sm border border-border bg-surface px-2 text-xs">
              <option value="feed">Pakan</option>
              <option value="seed">Bibit</option>
              <option value="treatment">Treatment</option>
              <option value="supply">Perlengkapan</option>
            </select>
            <input
              v-model="newItemPack"
              type="number"
              min="1"
              step="1"
              title="Isi per kemasan (kg)"
              placeholder="kg/sak"
              class="h-8 w-20 rounded-sm border border-border bg-surface px-2 text-xs tabular-nums"
            />
            <BaseButton size="sm" variant="primary" :loading="savingItem" @click="handleQuickAddItem">
              Simpan
            </BaseButton>
          </div>
          <p class="text-[10px] text-muted">
            Umumnya pelet <strong>-1 = 20 kg/sak</strong>, pelet <strong>-2 / -3 = 30 kg/sak</strong>. Satuan dasar <code>kg</code> otomatis dibuat.
          </p>
        </div>
      </div>

      <!-- Warehouse location with inline quick-add -->
      <div>
        <div class="mb-1 flex items-center justify-between gap-2">
          <label class="text-xs font-medium text-ink">Lokasi Gudang</label>
          <button
            type="button"
            class="inline-flex items-center gap-0.5 text-[11px] font-medium text-accent hover:underline cursor-pointer"
            @click="showAddLocation = !showAddLocation"
          >
            <Plus :size="12" />
            <span>{{ showAddLocation ? 'Tutup' : 'Tambah gudang baru' }}</span>
          </button>
        </div>

        <select v-model="locationId" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
          <option v-if="locations.length === 0" value="">Belum ada gudang</option>
          <option v-for="l in locations" :key="l.id" :value="l.id">{{ l.label }}</option>
        </select>

        <div v-if="showAddLocation" class="mt-2 rounded-sm border border-border bg-canvas p-2.5">
          <div class="flex gap-2">
            <input
              v-model="newLocationName"
              type="text"
              placeholder="Nama gudang (mis. Gudang Utama)"
              class="h-8 flex-1 rounded-sm border border-border bg-surface px-2.5 text-xs"
            />
            <BaseButton size="sm" variant="primary" :loading="savingLocation" @click="handleQuickAddLocation">
              Simpan
            </BaseButton>
          </div>
        </div>
      </div>

      <div v-if="hasPack" class="flex items-center justify-between gap-2 rounded-sm border border-border bg-canvas px-3 py-2 text-xs">
        <span class="text-muted">Satuan input (1 sak = <strong class="text-ink tabular-nums">{{ formatNumber(packFactor, 0) }} kg</strong>)</span>
        <div class="inline-flex rounded-sm border border-border bg-surface p-0.5">
          <button
            type="button"
            class="rounded-sm px-2.5 py-0.5 text-[11px] font-medium cursor-pointer"
            :class="inputUnit === 'sak' ? 'bg-navy text-white' : 'text-muted hover:text-ink'"
            @click="inputUnit = 'sak'"
          >
            Sak
          </button>
          <button
            type="button"
            class="rounded-sm px-2.5 py-0.5 text-[11px] font-medium cursor-pointer"
            :class="inputUnit === 'kg' ? 'bg-navy text-white' : 'text-muted hover:text-ink'"
            @click="inputUnit = 'kg'"
          >
            kg
          </button>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">
            Jumlah ({{ inputUnit === 'sak' && hasPack ? 'sak' : 'kg' }})
          </label>
          <input v-model="qty" type="number" step="0.01" min="0.01" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-ink">
            {{ hasPack ? 'Harga / Sak (Rp)' : 'Harga / kg (Rp)' }}
          </label>
          <input v-model="pricePerSak" type="number" step="100" min="1" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
        </div>
      </div>

      <template v-if="mode === 'purchase'">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Ongkos Kirim (Rp)</label>
            <input v-model="freightCost" type="number" step="100" min="0" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-ink">Cara Bayar</label>
            <select v-model="paymentMode" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs">
              <option value="cash">Tunai / Cash</option>
              <option value="credit">Tempo / Utang</option>
            </select>
          </div>
        </div>
        <div v-if="paymentMode === 'credit'">
          <label class="mb-1 block text-xs font-medium text-ink">Jatuh Tempo</label>
          <input v-model="dueDate" type="date" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
        </div>
      </template>

      <div>
        <label class="mb-1 block text-xs font-medium text-ink">Waktu Transaksi</label>
        <input v-model="eventDateTime" type="datetime-local" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs tabular-nums" />
      </div>

      <div v-if="mode === 'opening'">
        <label class="mb-1 block text-xs font-medium text-ink">Catatan (opsional)</label>
        <input v-model="note" type="text" placeholder="Stok awal gudang utama" class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs" />
      </div>

      <div class="rounded-sm border border-border bg-canvas px-3 py-2.5 text-xs space-y-1">
        <div class="flex justify-between gap-2">
          <span class="text-muted">Jumlah tersimpan</span>
          <span class="font-medium text-ink tabular-nums">
            <template v-if="qtyBaseKg !== null">
              {{ formatNumber(qtyBaseKg, 2) }} kg
              <span v-if="qtySakEquiv !== null" class="text-muted">
                ({{ formatNumber(qtySakEquiv, 2) }} sak @ {{ formatNumber(packFactor, 0) }} kg)
              </span>
            </template>
            <template v-else>—</template>
          </span>
        </div>
        <div class="flex justify-between gap-2 pt-1 border-t border-border">
          <span class="font-medium text-ink">Total Harga (otomatis)</span>
          <span class="text-sm font-semibold text-navy tabular-nums">{{ formatIDR(landedTotalPreview) }}</span>
        </div>
        <div v-if="hasPack" class="flex justify-between gap-2">
          <span class="text-muted">Perkiraan harga / sak (@ {{ formatNumber(packFactor, 0) }} kg)</span>
          <span class="font-semibold text-ink tabular-nums">
            {{ costPerSakPreview !== null ? `${formatIDR(costPerSakPreview, { decimals: 0 })} / sak` : '—' }}
          </span>
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-muted">Perkiraan harga / kg</span>
          <span class="tabular-nums text-muted">
            {{ costPerKgPreview !== null ? `${formatIDR(costPerKgPreview, { decimals: 2 })} / kg` : '—' }}
          </span>
        </div>
      </div>
    </form>

    <template #footer>
      <div class="flex justify-end gap-2">
        <BaseButton size="sm" variant="secondary" :disabled="submitting" @click="emit('close')">
          Batal
        </BaseButton>
        <BaseButton size="sm" variant="primary" type="submit" form="stock-receipt-form" :loading="submitting">
          Simpan Stok
        </BaseButton>
      </div>
    </template>
  </BaseDrawer>
</template>
