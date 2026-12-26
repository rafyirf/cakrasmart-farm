<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { ArrowLeft, RotateCw } from '@lucide/vue'
import { computePondVolumeLiters, getPondWithLatest } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import { useFarmStore } from '@/stores/farm'
import { formatDateTime, formatLiters, formatNumber } from '@/composables/useFormatting'
import type { PondLatestRow, PondRow } from '@/types/database'
import type { AppError } from '@/types/domain'
import StatusChip from '@/components/ui/StatusChip.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import KpiCard from '@/components/ui/KpiCard.vue'

const route = useRoute()
const farm = useFarmStore()

const loading = ref(false)
const error = ref<AppError | null>(null)
const pond = ref<PondRow | null>(null)
const latest = ref<PondLatestRow | null>(null)

const pondId = computed(() => String(route.params.id ?? ''))

const volumeLiters = computed(() => {
  if (!pond.value) return null
  return computePondVolumeLiters(pond.value)
})

function paramTone(status: string | undefined): 'ok' | 'warn' | 'danger' | 'stale' | 'neutral' {
  switch (status) {
    case 'valid':
      return 'ok'
    case 'error':
      return 'danger'
    case 'uncalibrated':
      return 'warn'
    case 'stale':
      return 'stale'
    default:
      return 'neutral'
  }
}

async function loadDetail() {
  const farmId = farm.currentFarmId
  if (!farmId || !pondId.value) return
  loading.value = true
  error.value = null
  try {
    const result = await getPondWithLatest(farmId, pondId.value)
    pond.value = result.pond
    latest.value = result.latest
  } catch (err) {
    error.value = normalizeError(err)
  } finally {
    loading.value = false
  }
}

watch([() => farm.currentFarmId, pondId], loadDetail)
onMounted(loadDetail)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <RouterLink
          to="/ponds"
          class="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-border bg-surface text-muted hover:text-ink"
          aria-label="Kembali ke daftar kolam"
        >
          <ArrowLeft :size="15" />
        </RouterLink>
        <div>
          <h1 class="text-lg font-semibold text-navy">
            {{ pond ? `${pond.code} — ${pond.name}` : 'Detail Kolam' }}
          </h1>
          <p v-if="pond" class="text-xs text-muted">
            Bentuk: {{ pond.shape === 'round' ? 'Bulat' : 'Persegi' }} · Volume:
            <span class="tabular-nums font-medium text-ink">{{ formatLiters(volumeLiters) }}</span>
          </p>
        </div>
      </div>

      <BaseButton size="sm" :loading="loading" @click="loadDetail">
        <RotateCw :size="13" />
        <span>Muat Ulang</span>
      </BaseButton>
    </div>

    <StateBanner v-if="error" tone="danger" :message="error.message" retryable @retry="loadDetail" />

    <div v-else-if="!loading && !pond" class="rounded-md border border-border bg-surface p-6 text-xs text-muted">
      Kolam tidak ditemukan atau berada di luar cakupan farm aktif Anda.
    </div>

    <template v-else-if="pond">
      <section class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          label="Suhu Air"
          :value="latest?.temperature !== null && latest?.temperature !== undefined ? `${formatNumber(latest.temperature, 2)} °C` : '—'"
          :hint="latest?.parameter_status?.reasons?.temperature ?? latest?.parameter_status?.temperature ?? 'Belum ada data'"
          :loading="loading"
        />
        <KpiCard
          label="pH"
          :value="latest?.ph !== null && latest?.ph !== undefined ? formatNumber(latest.ph, 2) : '—'"
          :hint="latest?.parameter_status?.reasons?.ph ?? latest?.parameter_status?.ph ?? 'Belum ada data'"
          :loading="loading"
        />
        <KpiCard
          label="TDS"
          :value="latest?.tds !== null && latest?.tds !== undefined ? `${formatNumber(latest.tds, 0)} ppm` : '—'"
          :hint="latest?.parameter_status?.reasons?.tds ?? latest?.parameter_status?.tds ?? 'Belum ada data'"
          :loading="loading"
        />
      </section>

      <section class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div class="rounded-md border border-border bg-surface p-4">
          <h2 class="text-sm font-semibold text-ink mb-3">Spesifikasi Fisik</h2>
          <dl class="grid grid-cols-2 gap-y-2.5 text-xs">
            <dt class="text-muted">Kode Kolam</dt>
            <dd class="font-medium text-ink">{{ pond.code }}</dd>
            <dt class="text-muted">Status</dt>
            <dd>
              <StatusChip :tone="pond.status === 'active' ? 'ok' : 'neutral'" :label="pond.status" />
            </dd>
            <template v-if="pond.shape === 'round'">
              <dt class="text-muted">Diameter</dt>
              <dd class="tabular-nums text-ink">{{ formatNumber(pond.diameter_m, 3) }} m</dd>
            </template>
            <template v-else>
              <dt class="text-muted">Panjang × Lebar</dt>
              <dd class="tabular-nums text-ink">
                {{ formatNumber(pond.length_m, 3) }} × {{ formatNumber(pond.width_m, 3) }} m
              </dd>
            </template>
            <dt class="text-muted">Tinggi Air</dt>
            <dd class="tabular-nums text-ink">{{ formatNumber(pond.water_depth_m, 3) }} m</dd>
            <dt class="text-muted">Volume Terhitung</dt>
            <dd class="tabular-nums font-semibold text-navy">{{ formatLiters(volumeLiters) }}</dd>
          </dl>
        </div>

        <div class="rounded-md border border-border bg-surface p-4">
          <div class="flex items-center justify-between mb-3">
            <h2 class="text-sm font-semibold text-ink">Status Telemetri Terakhir</h2>
            <StatusChip
              v-if="latest?.flags?.simulated"
              tone="warn"
              label="Data Simulasi"
            />
          </div>

          <p v-if="!latest" class="text-xs text-muted">
            Belum ada pembacaan dari perangkat IoT untuk kolam ini di tabel <code>pond_latest</code>.
          </p>

          <dl v-else class="grid grid-cols-2 gap-y-2.5 text-xs">
            <dt class="text-muted">Waktu Pengukuran</dt>
            <dd class="tabular-nums text-ink">{{ formatDateTime(latest.measured_at, farm.timezone) }}</dd>
            <dt class="text-muted">Waktu Diterima Server</dt>
            <dd class="tabular-nums text-ink">{{ formatDateTime(latest.received_at, farm.timezone) }}</dd>
            <dt class="text-muted">Status Suhu</dt>
            <dd>
              <StatusChip
                :tone="paramTone(latest.parameter_status?.temperature)"
                :label="latest.parameter_status?.temperature ?? 'unknown'"
              />
            </dd>
            <dt class="text-muted">Status pH</dt>
            <dd>
              <StatusChip
                :tone="paramTone(latest.parameter_status?.ph)"
                :label="latest.parameter_status?.ph ?? 'unknown'"
              />
            </dd>
            <dt class="text-muted">Status TDS</dt>
            <dd>
              <StatusChip
                :tone="paramTone(latest.parameter_status?.tds)"
                :label="latest.parameter_status?.tds ?? 'unknown'"
              />
            </dd>
            <dt class="text-muted">Sinkron Waktu</dt>
            <dd class="text-ink">{{ latest.flags?.time_synced === false ? 'Tidak tersinkron' : 'Ya' }}</dd>
          </dl>
        </div>
      </section>
    </template>
  </div>
</template>
