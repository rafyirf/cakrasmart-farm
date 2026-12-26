import type { RealtimeChannel } from '@supabase/supabase-js'
import { getSupabaseClient } from './supabase'
import type { PondLatestRow, PondRow, SensorKind, SensorReadingStatus } from '@/types/database'

export type HistoryRangeKey = '1h' | '24h' | '7d' | '30d'

export interface SensorReadingRow {
  id: string
  farm_id: string
  pond_id: string
  device_id: string
  measured_at: string
  received_at: string
  bucket_at: string
  temperature: number | null
  ph: number | null
  tds: number | null
  parameter_status: PondLatestRow['parameter_status']
  flags: PondLatestRow['flags']
}

export const STALE_THRESHOLD_MS = 30_000
export const OFFLINE_THRESHOLD_MS = 90_000

export const RANGE_OPTIONS: Array<{ key: HistoryRangeKey; label: string; ms: number; limit: number }> = [
  { key: '1h', label: '1 Jam', ms: 60 * 60 * 1000, limit: 120 },
  { key: '24h', label: '24 Jam', ms: 24 * 60 * 60 * 1000, limit: 320 },
  { key: '7d', label: '7 Hari', ms: 7 * 24 * 60 * 60 * 1000, limit: 600 },
  { key: '30d', label: '30 Hari', ms: 30 * 24 * 60 * 60 * 1000, limit: 1000 },
]

export type WaterQualityLevel = 'normal' | 'warning' | 'critical' | 'unknown'

export interface ParameterEvaluation {
  sensorStatus: SensorReadingStatus | 'missing'
  waterStatus: WaterQualityLevel
  value: number | null
  reason?: string
}

/**
 * Evaluates sensor health SEPARATELY from water-quality status (PRD §5.3 & FR-04).
 * Invalid/error/missing/uncalibrated readings NEVER produce a "normal" water status.
 */
export function evaluateParameter(
  param: SensorKind,
  latest: PondLatestRow | undefined,
  nowMs: number,
): ParameterEvaluation {
  if (!latest) {
    return { sensorStatus: 'missing', waterStatus: 'unknown', value: null }
  }

  const rawStatus = latest.parameter_status?.[param]
  const reason = latest.parameter_status?.reasons?.[param]
  const rawValue = latest[param]
  const ageMs = nowMs - new Date(latest.measured_at).getTime()

  if (rawStatus === 'error' || rawValue === null || rawValue === undefined) {
    return {
      sensorStatus: rawStatus === 'uncalibrated' ? 'uncalibrated' : 'error',
      waterStatus: 'unknown',
      value: null,
      reason: reason ?? (rawStatus === 'error' ? 'sensor_error' : 'no_value'),
    }
  }

  if (rawStatus === 'uncalibrated') {
    return { sensorStatus: 'uncalibrated', waterStatus: 'unknown', value: Number(rawValue), reason }
  }

  const sensorStatus: SensorReadingStatus =
    ageMs > STALE_THRESHOLD_MS || rawStatus === 'stale' ? 'stale' : 'valid'

  if (sensorStatus === 'stale') {
    return { sensorStatus: 'stale', waterStatus: 'unknown', value: Number(rawValue), reason }
  }

  const num = Number(rawValue)
  if (!Number.isFinite(num)) {
    return { sensorStatus: 'error', waterStatus: 'unknown', value: null, reason: 'invalid_number' }
  }

  // Initial operational thresholds per PRD §5.3 (NOT universal diagnosis)
  if (param === 'temperature') {
    if (num >= 26 && num <= 30) return { sensorStatus, waterStatus: 'normal', value: num }
    if ((num >= 24 && num < 26) || (num > 30 && num <= 32)) {
      return { sensorStatus, waterStatus: 'warning', value: num }
    }
    return { sensorStatus, waterStatus: 'critical', value: num }
  }

  if (param === 'ph') {
    if (num >= 6.5 && num <= 8.0) return { sensorStatus, waterStatus: 'normal', value: num }
    if ((num >= 6.0 && num < 6.5) || (num > 8.0 && num <= 9.0)) {
      return { sensorStatus, waterStatus: 'warning', value: num }
    }
    return { sensorStatus, waterStatus: 'critical', value: num }
  }

  // TDS without approved per-pond baseline MUST report 'unknown' (PRD AC-09)
  return {
    sensorStatus,
    waterStatus: 'unknown',
    value: num,
    reason: 'baseline_not_set',
  }
}

export function evaluateConnectionState(
  latest: PondLatestRow | undefined,
  nowMs: number,
): 'live' | 'stale' | 'offline' | 'simulated' | 'empty' {
  if (!latest) return 'empty'
  if (latest.flags?.simulated) return 'simulated'
  const ageMs = nowMs - new Date(latest.measured_at).getTime()
  if (ageMs > OFFLINE_THRESHOLD_MS) return 'offline'
  if (ageMs > STALE_THRESHOLD_MS) return 'stale'
  return 'live'
}

export async function fetchMonitoringSnapshot(farmId: string): Promise<{
  ponds: PondRow[]
  latest: PondLatestRow[]
}> {
  const supabase = getSupabaseClient()
  const [pondsRes, latestRes] = await Promise.all([
    supabase
      .from('ponds')
      .select('id, farm_id, code, name, shape, diameter_m, length_m, width_m, water_depth_m, status, created_at, created_by')
      .eq('farm_id', farmId)
      .neq('status', 'archived')
      .order('code', { ascending: true }),
    supabase
      .from('pond_latest')
      .select('*')
      .eq('farm_id', farmId),
  ])

  if (pondsRes.error) throw pondsRes.error
  if (latestRes.error) throw latestRes.error

  return {
    ponds: (pondsRes.data ?? []) as PondRow[],
    latest: (latestRes.data ?? []) as PondLatestRow[],
  }
}

export async function fetchPondHistory(
  farmId: string,
  pondId: string,
  rangeKey: HistoryRangeKey,
): Promise<SensorReadingRow[]> {
  const supabase = getSupabaseClient()
  const range = RANGE_OPTIONS.find((r) => r.key === rangeKey) ?? RANGE_OPTIONS[1]!
  const fromIso = new Date(Date.now() - range.ms).toISOString()

  const { data, error } = await supabase
    .from('sensor_readings')
    .select('id, farm_id, pond_id, device_id, measured_at, received_at, bucket_at, temperature, ph, tds, parameter_status, flags')
    .eq('farm_id', farmId)
    .eq('pond_id', pondId)
    .gte('measured_at', fromIso)
    .order('measured_at', { ascending: true })
    .limit(range.limit)

  if (error) throw error
  return (data ?? []) as SensorReadingRow[]
}

export function subscribePondLatest(
  farmId: string,
  onChange: (row: PondLatestRow) => void,
  onStatus?: (status: string) => void,
): RealtimeChannel {
  const supabase = getSupabaseClient()
  return supabase
    .channel(`pond-latest-${farmId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'pond_latest',
        filter: `farm_id=eq.${farmId}`,
      },
      (payload) => {
        if (payload.new && typeof payload.new === 'object' && 'pond_id' in payload.new) {
          onChange(payload.new as PondLatestRow)
        }
      },
    )
    .subscribe((status) => {
      onStatus?.(status)
    })
}
