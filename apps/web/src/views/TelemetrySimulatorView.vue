<script setup lang="ts">
import { computed, ref } from 'vue'
import { Copy, Check } from '@lucide/vue'
import type { TelemetryPayloadV1 } from '@/types/domain'
import StatusChip from '@/components/ui/StatusChip.vue'
import StateBanner from '@/components/ui/StateBanner.vue'
import BaseButton from '@/components/ui/BaseButton.vue'

type Scenario = 'normal' | 'ds18b20_disconnect' | 'tds_saturation' | 'invalid_ph' | 'negative_tds'

const scenario = ref<Scenario>('normal')
const pondId = ref('10000000-0000-4000-8000-000000000006')
const deviceId = ref('10000000-0000-4000-8000-000000000010')
const copied = ref(false)

const payload = computed<TelemetryPayloadV1>(() => {
  const base: TelemetryPayloadV1 = {
    batch_id: `sim:dev-01:${scenario.value}`,
    device_id: deviceId.value,
    firmware_version: '1.0.0-sim',
    measured_at: new Date().toISOString(),
    time_synced: true,
    wifi_rssi: -58,
    readings: [
      {
        pond_id: pondId.value,
        temperature: { value: 28.4, status: 'valid', sensor_id: '10000000-0000-4000-8000-000000000011' },
        ph: { value: 7.2, status: 'valid', sensor_id: '10000000-0000-4000-8000-000000000012' },
        tds: { value: 385, status: 'valid', sensor_id: '10000000-0000-4000-8000-000000000013' },
        calibration_versions: { ph: 2, tds: 1 },
      },
    ],
  }

  const r = base.readings[0]!
  if (scenario.value === 'ds18b20_disconnect') {
    r.temperature = { value: -127, status: 'valid', sensor_id: r.temperature.sensor_id }
  } else if (scenario.value === 'tds_saturation') {
    r.tds = { value: null, status: 'error', sensor_id: r.tds.sensor_id, reason: 'adc_saturation' }
  } else if (scenario.value === 'invalid_ph') {
    r.ph = { value: 15, status: 'valid', sensor_id: r.ph.sensor_id }
  } else if (scenario.value === 'negative_tds') {
    r.tds = { value: -1, status: 'valid', sensor_id: r.tds.sensor_id }
  }
  return base
})

const validationIssues = computed<string[]>(() => {
  const issues: string[] = []
  const r = payload.value.readings[0]!

  if (r.temperature.status === 'valid') {
    if (r.temperature.value === null || r.temperature.value < -55 || r.temperature.value > 125) {
      issues.push('temperature.value harus di antara -55 dan 125 °C (nilai -127 adalah error DS18B20).')
    }
  } else if (r.temperature.value !== null || !r.temperature.reason) {
    issues.push('Status temperature non-valid wajib memiliki value: null dan reason.')
  }

  if (r.ph.status === 'valid') {
    if (r.ph.value === null || r.ph.value < 0 || r.ph.value > 14) {
      issues.push('ph.value harus di antara 0 dan 14.')
    }
  } else if (r.ph.value !== null || !r.ph.reason) {
    issues.push('Status ph non-valid wajib memiliki value: null dan reason.')
  }

  if (r.tds.status === 'valid') {
    if (r.tds.value === null || r.tds.value < 0) {
      issues.push('tds.value tidak boleh negatif.')
    }
  } else if (r.tds.value !== null || !r.tds.reason) {
    issues.push('Status tds non-valid wajib memiliki value: null dan reason.')
  }

  return issues
})

const jsonPreview = computed(() => JSON.stringify(payload.value, null, 2))

async function copyPayload() {
  await navigator.clipboard.writeText(jsonPreview.value)
  copied.value = true
  window.setTimeout(() => {
    copied.value = false
  }, 2000)
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div class="flex items-center gap-2">
          <h1 class="text-lg font-semibold text-navy">Simulasi Telemetri</h1>
          <StatusChip tone="warn" label="SIMULASI · DEV ONLY" />
        </div>
        <p class="text-xs text-muted">
          Generator payload lokal sesuai <code>contracts/telemetry.schema.json</code>. Tidak mengirim data ke Supabase.
        </p>
      </div>
      <BaseButton size="sm" @click="copyPayload">
        <Check v-if="copied" :size="13" />
        <Copy v-else :size="13" />
        <span>{{ copied ? 'Disalin' : 'Salin JSON' }}</span>
      </BaseButton>
    </div>

    <StateBanner
      tone="warn"
      title="Terisolasi dari data produksi"
      message="Halaman ini hanya tersedia saat VITE_APP_ENV bukan 'production'. Nilai sensor invalid (-127, pH 15, TDS negatif) ditolak sebagai error validasi skema, terpisah dari status kualitas air."
    />

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div class="rounded-md border border-border bg-surface p-4 space-y-3">
        <h2 class="text-sm font-semibold text-ink">Skenario Uji</h2>
        <div>
          <label for="sim-scenario" class="mb-1 block text-xs font-medium text-muted">Pilih kasus</label>
          <select
            id="sim-scenario"
            v-model="scenario"
            class="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs text-ink"
          >
            <option value="normal">Valid — pembacaan normal</option>
            <option value="tds_saturation">Valid skema — TDS error (adc_saturation, null)</option>
            <option value="ds18b20_disconnect">Ditolak — DS18B20 -127 °C</option>
            <option value="invalid_ph">Ditolak — pH 15 (di luar 0–14)</option>
            <option value="negative_tds">Ditolak — TDS -1 ppm</option>
          </select>
        </div>

        <div>
          <label for="sim-device" class="mb-1 block text-xs font-medium text-muted">device_id (UUID)</label>
          <input
            id="sim-device"
            v-model="deviceId"
            type="text"
            class="h-8 w-full rounded-sm border border-border bg-canvas px-2.5 font-mono text-[11px] text-ink"
          />
        </div>

        <div>
          <label for="sim-pond" class="mb-1 block text-xs font-medium text-muted">pond_id (UUID)</label>
          <input
            id="sim-pond"
            v-model="pondId"
            type="text"
            class="h-8 w-full rounded-sm border border-border bg-canvas px-2.5 font-mono text-[11px] text-ink"
          />
        </div>

        <div class="border-t border-border pt-3">
          <p class="mb-1.5 text-xs font-semibold text-ink">Hasil Validasi Skema</p>
          <StatusChip
            v-if="validationIssues.length === 0"
            tone="ok"
            label="Payload sesuai kontrak v1"
          />
          <template v-else>
            <StatusChip tone="danger" :label="`${validationIssues.length} pelanggaran skema`" />
            <ul class="mt-2 list-disc pl-4 space-y-1 text-xs text-danger">
              <li v-for="issue in validationIssues" :key="issue">{{ issue }}</li>
            </ul>
          </template>
        </div>
      </div>

      <div class="lg:col-span-2 rounded-md border border-border bg-surface overflow-hidden">
        <div class="border-b border-border bg-canvas px-4 py-2.5 text-xs font-semibold text-muted">
          Pratinjau Payload JSON (v1)
        </div>
        <pre class="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed text-ink">{{ jsonPreview }}</pre>
      </div>
    </div>
  </div>
</template>
