import type { FarmRole } from './database'

export interface ActiveMembership {
  id: string
  farmId: string
  farmName: string
  timezone: string
  currency: string
  role: FarmRole
  active: boolean
}

export type MasterTypeSlug =
  | 'ikan'
  | 'satuan'
  | 'pakan'
  | 'item'
  | 'lokasi'
  | 'supplier'
  | 'pelanggan'
  | 'akun'
  | 'kategori'
  | 'standar'

export interface MasterSectionMeta {
  slug: MasterTypeSlug
  label: string
  description: string
  ownerOnly: boolean
}

export interface AppError {
  code: string
  message: string
  detail?: string
}

export interface TelemetryPayloadV1 {
  batch_id: string
  device_id: string
  firmware_version: string
  measured_at: string
  time_synced: boolean
  wifi_rssi?: number
  readings: Array<{
    pond_id: string
    temperature: { value: number | null; status: 'valid' | 'error' | 'uncalibrated' | 'stale'; sensor_id: string; reason?: string }
    ph: { value: number | null; status: 'valid' | 'error' | 'uncalibrated' | 'stale'; sensor_id: string; reason?: string }
    tds: { value: number | null; status: 'valid' | 'error' | 'uncalibrated' | 'stale'; sensor_id: string; reason?: string }
    calibration_versions: { temperature?: number; ph?: number; tds?: number }
  }>
}
