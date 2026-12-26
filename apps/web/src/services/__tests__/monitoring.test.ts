import { describe, it, expect } from 'vitest'
import { computeHistoryStats, evaluateConnectionState, evaluateParameter, type SensorReadingRow } from '../monitoring'
import type { PondLatestRow } from '@/types/database'

const NOW = Date.parse('2026-12-26T08:00:00Z')

function makeLatest(overrides: Partial<PondLatestRow> = {}): PondLatestRow {
  return {
    id: '1',
    farm_id: 'f1',
    pond_id: 'p1',
    device_id: 'd1',
    measured_at: '2026-12-26T07:59:50Z',
    received_at: '2026-12-26T07:59:51Z',
    temperature: 28.4,
    ph: 7.2,
    tds: 400,
    parameter_status: { temperature: 'valid', ph: 'valid', tds: 'valid' },
    sensor_ids: {},
    calibration_versions: {},
    flags: {},
    created_at: '2026-12-26T07:59:51Z',
    created_by: null,
    ...overrides,
  }
}

describe('monitoring evaluation', () => {
  it('classifies valid temperature and pH readings', () => {
    expect(evaluateParameter('temperature', makeLatest(), NOW).waterStatus).toBe('normal')
    expect(evaluateParameter('ph', makeLatest(), NOW).waterStatus).toBe('normal')
    expect(evaluateParameter('ph', makeLatest({ ph: 6.2 }), NOW).waterStatus).toBe('warning')
    expect(evaluateParameter('temperature', makeLatest({ temperature: 33 }), NOW).waterStatus).toBe('critical')
  })

  it('keeps TDS unknown without baseline (AC-09)', () => {
    const res = evaluateParameter('tds', makeLatest({ tds: 500 }), NOW)
    expect(res.sensorStatus).toBe('valid')
    expect(res.waterStatus).toBe('unknown')
    expect(res.reason).toBe('baseline_not_set')
  })

  it('separates sensor error from water quality status (AC-05)', () => {
    const res = evaluateParameter(
      'tds',
      makeLatest({ tds: null, parameter_status: { temperature: 'valid', ph: 'valid', tds: 'error' } }),
      NOW,
    )
    expect(res.sensorStatus).toBe('error')
    expect(res.waterStatus).toBe('unknown')
    expect(res.value).toBeNull()
  })

  it('detects live, stale (>30s), offline (>90s), and simulated states', () => {
    expect(evaluateConnectionState(undefined, NOW)).toBe('empty')
    expect(evaluateConnectionState(makeLatest({ measured_at: '2026-12-26T07:59:50Z' }), NOW)).toBe('live')
    expect(evaluateConnectionState(makeLatest({ measured_at: '2026-12-26T07:59:15Z' }), NOW)).toBe('stale')
    expect(evaluateConnectionState(makeLatest({ measured_at: '2026-12-26T07:58:00Z' }), NOW)).toBe('offline')
    expect(evaluateConnectionState(makeLatest({ flags: { simulated: true } }), NOW)).toBe('simulated')
  })

  it('computes min/max/avg over valid readings and excludes nulls/errors', () => {
    const base: SensorReadingRow = {
      id: '1', farm_id: 'f1', pond_id: 'p1', device_id: 'd1',
      measured_at: '2026-12-26T07:00:00Z', received_at: '2026-12-26T07:00:00Z', bucket_at: '2026-12-26T07:00:00Z',
      temperature: 27, ph: 7, tds: 400, parameter_status: { temperature: 'valid', ph: 'valid', tds: 'valid' }, flags: {},
    }
    const stats = computeHistoryStats(
      [
        { ...base, id: '1', temperature: 26 },
        { ...base, id: '2', temperature: 28 },
        { ...base, id: '3', temperature: 30 },
        { ...base, id: '4', temperature: null, parameter_status: { temperature: 'error' } },
      ],
      'temperature',
    )
    expect(stats).toEqual({ count: 3, min: 26, max: 30, avg: 28 })
  })

  it('evaluates TDS against configured baseline when provided', () => {
    const th = { temperatureMin: 26, temperatureMax: 30, phMin: 6.5, phMax: 8, tdsBaseline: 400, tdsDeviationPct: 20 }
    expect(evaluateParameter('tds', makeLatest({ tds: 420 }), NOW, th).waterStatus).toBe('normal')
    expect(evaluateParameter('tds', makeLatest({ tds: 500 }), NOW, th).waterStatus).toBe('warning')
    expect(evaluateParameter('tds', makeLatest({ tds: 600 }), NOW, th).waterStatus).toBe('critical')
  })
})
