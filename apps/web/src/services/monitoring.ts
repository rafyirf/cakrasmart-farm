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

export interface OperationalThresholds {
  temperatureMin: number
  temperatureMax: number
  phMin: number
  phMax: number
  tdsBaseline: number | null
  tdsDeviationPct: number
}

export const DEFAULT_THRESHOLDS: OperationalThresholds = {
  temperatureMin: 26,
  temperatureMax: 30,
  phMin: 6.5,
  phMax: 8.0,
  tdsBaseline: null,
  tdsDeviationPct: 20,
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

export interface HistoryStats {
  count: number
  min: number | null
  max: number | null
  avg: number | null
}

/**
 * Computes min / max / avg over valid non-null readings only.
 */
export function computeHistoryStats(
  readings: SensorReadingRow[],
  metric: SensorKind,
): HistoryStats {
  const validValues: number[] = []
  for (const row of readings) {
    const raw = row[metric]
    const status = row.parameter_status?.[metric]
    if (raw === null || raw === undefined || status === 'error' || status === 'uncalibrated') {
      continue
    }
    const num = Number(raw)
    if (Number.isFinite(num)) validValues.push(num)
  }
  if (validValues.length === 0) {
    return { count: 0, min: null, max: null, avg: null }
  }
  let min = validValues[0]!
  let max = validValues[0]!
  let sum = 0
  for (const v of validValues) {
    if (v < min) min = v
    if (v > max) max = v
    sum += v
  }
  return {
    count: validValues.length,
    min,
    max,
    avg: sum / validValues.length,
  }
}

/**
 * Evaluates sensor health SEPARATELY from water-quality status.
 * Invalid/error/missing/uncalibrated readings NEVER produce a "normal" water status.
 */
export function evaluateParameter(
  param: SensorKind,
  latest: PondLatestRow | undefined,
  nowMs: number,
  thresholds: OperationalThresholds = DEFAULT_THRESHOLDS,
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

  if (param === 'temperature') {
    if (num >= thresholds.temperatureMin && num <= thresholds.temperatureMax) {
      return { sensorStatus, waterStatus: 'normal', value: num }
    }
    if (
      (num >= thresholds.temperatureMin - 2 && num < thresholds.temperatureMin) ||
      (num > thresholds.temperatureMax && num <= thresholds.temperatureMax + 2)
    ) {
      return { sensorStatus, waterStatus: 'warning', value: num }
    }
    return { sensorStatus, waterStatus: 'critical', value: num }
  }

  if (param === 'ph') {
    if (num >= thresholds.phMin && num <= thresholds.phMax) {
      return { sensorStatus, waterStatus: 'normal', value: num }
    }
    if (
      (num >= thresholds.phMin - 0.5 && num < thresholds.phMin) ||
      (num > thresholds.phMax && num <= thresholds.phMax + 1.0)
    ) {
      return { sensorStatus, waterStatus: 'warning', value: num }
    }
    return { sensorStatus, waterStatus: 'critical', value: num }
  }

  // TDS without baseline MUST report 'unknown'
  if (thresholds.tdsBaseline === null || thresholds.tdsBaseline <= 0) {
    return {
      sensorStatus,
      waterStatus: 'unknown',
      value: num,
      reason: 'baseline_not_set',
    }
  }

  const deviationPct = (Math.abs(num - thresholds.tdsBaseline) / thresholds.tdsBaseline) * 100
  if (deviationPct <= thresholds.tdsDeviationPct) {
    return { sensorStatus, waterStatus: 'normal', value: num }
  }
  if (deviationPct <= thresholds.tdsDeviationPct * 1.5) {
    return { sensorStatus, waterStatus: 'warning', value: num }
  }
  return { sensorStatus, waterStatus: 'critical', value: num }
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

export function loadStoredThresholds(farmId: string, pondId: string): OperationalThresholds {
  try {
    const raw = localStorage.getItem(`cakra_thresholds_${farmId}_${pondId}`)
    if (!raw) return { ...DEFAULT_THRESHOLDS }
    const parsed = JSON.parse(raw) as Partial<OperationalThresholds>
    return {
      temperatureMin: Number.isFinite(parsed.temperatureMin) ? Number(parsed.temperatureMin) : DEFAULT_THRESHOLDS.temperatureMin,
      temperatureMax: Number.isFinite(parsed.temperatureMax) ? Number(parsed.temperatureMax) : DEFAULT_THRESHOLDS.temperatureMax,
      phMin: Number.isFinite(parsed.phMin) ? Number(parsed.phMin) : DEFAULT_THRESHOLDS.phMin,
      phMax: Number.isFinite(parsed.phMax) ? Number(parsed.phMax) : DEFAULT_THRESHOLDS.phMax,
      tdsBaseline: parsed.tdsBaseline && Number.isFinite(parsed.tdsBaseline) && parsed.tdsBaseline > 0 ? Number(parsed.tdsBaseline) : null,
      tdsDeviationPct: Number.isFinite(parsed.tdsDeviationPct) && Number(parsed.tdsDeviationPct) > 0 ? Number(parsed.tdsDeviationPct) : DEFAULT_THRESHOLDS.tdsDeviationPct,
    }
  } catch {
    return { ...DEFAULT_THRESHOLDS }
  }
}

export function saveStoredThresholds(
  farmId: string,
  pondId: string,
  thresholds: OperationalThresholds,
): void {
  try {
    localStorage.setItem(`cakra_thresholds_${farmId}_${pondId}`, JSON.stringify(thresholds))
  } catch {
    // ignore storage quota errors
  }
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
