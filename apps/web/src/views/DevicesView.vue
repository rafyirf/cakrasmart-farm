<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RotateCw, Cpu } from '@lucide/vue'
import { listDevicesSafe } from '@/services/devices'
import { isRpcNotDeployedError } from '@/services/ponds'
import { normalizeError } from '@/services/errors'
import { useFarmStore } from '@/stores/farm'
import { formatDateTime, formatRelativeAge } from '@/composables/useFormatting'
import type { SafeDeviceRow } from '@/types/database'
import type { AppError } from '@/types/domain'
import StatusChip from '@/components/ui/StatusChip.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import BaseButton from '@/components/ui/BaseButton.vue'

const farm = useFarmStore()
const loading = ref(false)
const rpcMissing = ref(false)
const error = ref<AppError | null>(null)
const devices = ref<SafeDeviceRow[]>([])

function deviceTone(row: SafeDeviceRow): { tone: 'ok' | 'warn' | 'danger' | 'stale'; label: string } {
  if (row.status === 'revoked') return { tone: 'danger', label: 'Dicabut' }
  if (row.status === 'maintenance') return { tone: 'warn', label: 'Perawatan' }
  if (!row.last_seen) return { tone: 'stale', label: 'Belum terhubung' }
  const ageMs = Date.now() - new Date(row.last_seen).getTime()
  if (ageMs > 90_000) return { tone: 'danger', label: 'Offline' }
  return { tone: 'ok', label: 'Online' }
}

async function loadDevices() {
  const farmId = farm.currentFarmId
  if (!farmId) return
  loading.value = true
  error.value = null
  rpcMissing.value = false
  try {
    devices.value = await listDevicesSafe(farmId)
  } catch (err) {
    if (isRpcNotDeployedError(err, 'list_devices_safe')) {
      rpcMissing.value = true
    } else {
      error.value = normalizeError(err)
    }
  } finally {
    loading.value = false
  }
}

watch(() => farm.currentFarmId, loadDevices)
onMounted(loadDevices)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold text-navy">Perangkat IoT (Owner)</h1>
        <p class="text-xs text-muted">
          Pembacaan aman tanpa kolom <code>token_hash</code>. Endpoint ingestion:
          <code>/functions/v1/iot-telemetry</code>
        </p>
      </div>
      <BaseButton size="sm" :loading="loading" @click="loadDevices">
        <RotateCw :size="13" />
        <span>Muat Ulang</span>
      </BaseButton>
    </div>

    <StateBanner
      v-if="rpcMissing"
      tone="warn"
      title="RPC list_devices_safe belum terpasang"
      message="Tabel public.devices sengaja diblokir dari akses klien langsung untuk melindungi token_hash. Terapkan usulan migrasi inkremental list_devices_safe setelah inspeksi database live selesai."
    />

    <StateBanner v-else-if="error" tone="danger" :message="error.message" retryable @retry="loadDevices" />

    <div v-else-if="loading && devices.length === 0" class="rounded-md border border-border bg-surface p-6 text-xs text-muted">
      Memuat daftar perangkat...
    </div>

    <EmptyState
      v-else-if="devices.length === 0"
      :icon="Cpu"
      title="Belum ada perangkat terdaftar"
      description="Antarmuka registrasi perangkat, pemetaan sensor ke kolam, dan log kalibrasi akan dilengkapi pada Fase 3."
    />

    <div v-else class="rounded-md border border-border bg-surface overflow-hidden">
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Kode Perangkat</th>
              <th>Status</th>
              <th>Firmware</th>
              <th class="text-right">Versi Konfig</th>
              <th>Terakhir Terlihat</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="device in devices" :key="device.id">
              <td class="font-semibold text-navy">{{ device.code }}</td>
              <td>
                <StatusChip :tone="deviceTone(device).tone" :label="deviceTone(device).label" />
              </td>
              <td class="tabular-nums text-muted">{{ device.firmware_version ?? '—' }}</td>
              <td class="text-right tabular-nums">{{ device.config_version }}</td>
              <td class="tabular-nums text-muted whitespace-nowrap">
                {{
                  device.last_seen
                    ? `${formatRelativeAge(device.last_seen)} (${formatDateTime(device.last_seen, farm.timezone)})`
                    : '—'
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
