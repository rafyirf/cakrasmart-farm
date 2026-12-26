/**
 * Baseline database types mapped directly from supabase/migrations/202612250001_schema.sql
 * and supabase/migrations/202612250002_rls.sql + 202612250003_posting_reference.sql.
 *
 * NOTE: Regenerate against the live Supabase project with `supabase gen types typescript`
 * once live DB inspection and incremental migrations are confirmed.
 */

export type FarmRole = 'owner' | 'operator'
export type PondShape = 'round' | 'rectangular'
export type PondStatus = 'empty' | 'active' | 'maintenance' | 'archived'
export type ItemKind = 'feed' | 'seed' | 'treatment' | 'supply'
export type AccountKind = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'
export type CategoryKind = 'expense' | 'revenue'
export type CycleStatus = 'draft' | 'active' | 'harvesting' | 'pending_close' | 'closed' | 'cancelled'
export type AlertSeverity = 'warning' | 'critical' | 'error'
export type AlertStatus = 'open' | 'acknowledged' | 'resolved'
export type SensorKind = 'temperature' | 'ph' | 'tds'
export type SensorReadingStatus = 'valid' | 'error' | 'uncalibrated' | 'stale'

export interface JsonParameterReading {
  value: number | null
  status: SensorReadingStatus
  sensor_id: string
  reason?: string
}

export interface ParameterStatusMap {
  temperature?: SensorReadingStatus
  ph?: SensorReadingStatus
  tds?: SensorReadingStatus
  reasons?: Partial<Record<SensorKind, string>>
}

export interface CalibrationVersionMap {
  temperature?: number
  ph?: number
  tds?: number
}

export interface TelemetryFlags {
  simulated?: boolean
  time_synced?: boolean
  wifi_rssi?: number
  [key: string]: unknown
}

export interface FarmRow {
  id: string
  name: string
  timezone: string
  currency: string
  created_at: string
}

export interface ProfileRow {
  user_id: string
  display_name: string
  created_at: string
}

export interface FarmMemberRow {
  id: string
  farm_id: string
  user_id: string
  role: FarmRole
  active: boolean
  created_at: string
  created_by: string | null
}

export interface PondRow {
  id: string
  farm_id: string
  code: string
  name: string
  shape: PondShape
  diameter_m: number | null
  length_m: number | null
  width_m: number | null
  water_depth_m: number
  status: PondStatus
  created_at: string
  created_by: string | null
}

export interface MasterFishTypeRow {
  id: string
  farm_id: string
  code: string
  species: string
  size_label: string | null
  default_weight_g: number | null
  active: boolean
  created_at: string
  created_by: string | null
}

export interface MasterUnitRow {
  id: string
  farm_id: string
  code: string
  dimension: string
  base_factor: number
  active: boolean
  created_at: string
  created_by: string | null
}

export interface MasterItemRow {
  id: string
  farm_id: string
  sku: string
  kind: ItemKind
  name: string
  base_unit_id: string
  pack_factor: number
  protein_pct: number | null
  reference_price: number | null
  active: boolean
  created_at: string
  created_by: string | null
}

export interface MasterSupplierRow {
  id: string
  farm_id: string
  code: string
  name: string
  contact: string | null
  address: string | null
  active: boolean
  created_at: string
  created_by: string | null
}

export interface MasterCustomerRow {
  id: string
  farm_id: string
  code: string
  name: string
  contact: string | null
  address: string | null
  active: boolean
  created_at: string
  created_by: string | null
}

export interface MasterCategoryRow {
  id: string
  farm_id: string
  code: string
  name: string
  kind: CategoryKind
  default_account_id: string
  active: boolean
  created_at: string
  created_by: string | null
}

export interface ChartOfAccountRow {
  id: string
  farm_id: string
  code: string
  name: string
  kind: AccountKind
  active: boolean
  created_at: string
  created_by: string | null
}

export interface InventoryLocationRow {
  id: string
  farm_id: string
  code: string
  name: string
  active: boolean
  created_at: string
  created_by: string | null
}

export interface MasterCultivationStandardRow {
  id: string
  farm_id: string
  fish_type_id: string
  version: number
  phase: string
  size_min_g: number | null
  size_max_g: number | null
  feeding_rate: number | null
  target_fcr: number | null
  target_sr: number | null
  effective_from: string
  created_at: string
  created_by: string | null
}

export interface CultivationCycleRow {
  id: string
  farm_id: string
  code: string
  fish_type_id: string
  status: CycleStatus
  planned_start: string | null
  planned_end: string | null
  actual_start: string | null
  actual_end: string | null
  target_abw_g: number | null
  target_sr: number | null
  target_fcr: number | null
  created_at: string
  created_by: string | null
}

export interface PondLatestRow {
  id: string
  farm_id: string
  pond_id: string
  device_id: string
  measured_at: string
  received_at: string
  temperature: number | null
  ph: number | null
  tds: number | null
  parameter_status: ParameterStatusMap
  sensor_ids: Record<string, string>
  calibration_versions: CalibrationVersionMap
  flags: TelemetryFlags
  created_at: string
  created_by: string | null
}

export interface AlertRow {
  id: string
  farm_id: string
  pond_id: string | null
  device_id: string | null
  parameter: string | null
  rule_key: string
  severity: AlertSeverity
  status: AlertStatus
  first_at: string
  last_at: string
  acknowledged_at: string | null
  resolved_at: string | null
  created_at: string
  created_by: string | null
}

export interface FeedCatalogItem {
  item_id: string
  sku: string
  name: string
  unit_code: string
  pack_factor: number
}

export interface SafeDeviceRow {
  id: string
  code: string
  firmware_version: string | null
  status: 'active' | 'revoked' | 'maintenance'
  last_seen: string | null
  config_version: number
}
