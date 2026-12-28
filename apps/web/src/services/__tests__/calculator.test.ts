import { describe, it, expect } from 'vitest'
import {
  calculateFeedRequirement,
  calculatePhaseBreakdown,
  DEFAULT_FEED_PHASES,
  estimateDurationDaysBySgr,
} from '../calculator'

describe('feed requirement calculator', () => {
  it('matches the reference photo formula (3000 fish, 10g -> 120g, SR 90%, FCR 1.20)', () => {
    const res = calculateFeedRequirement({
      stockCount: 3000,
      initialWeightG: 10,
      harvestWeightG: 120,
      survivalRatePct: 90,
      fcr: 1.2,
      bufferPct: 0,
      sackKg: 30,
      pricePerSack: 420500,
      cycleDays: 90,
    })

    expect(res.valid).toBe(true)
    expect(res.survivingFish).toBe(2700)
    expect(res.targetHarvestBiomassKg).toBeCloseTo(324, 5)
    expect(res.netGainKg).toBeCloseTo(294, 5)
    expect(res.totalFeedKg).toBeCloseTo(352.8, 5)
    expect(res.sacksNeeded).toBe(12)
  })

  it('applies field buffer and computes shortage against warehouse stock', () => {
    const res = calculateFeedRequirement({
      stockCount: 3000,
      initialWeightG: 10,
      harvestWeightG: 120,
      survivalRatePct: 90,
      fcr: 1.2,
      bufferPct: 10,
      sackKg: 30,
      pricePerSack: 420000,
      cycleDays: 90,
      currentStockKg: 200,
    })

    expect(res.bufferFeedKg).toBeCloseTo(35.28, 5)
    expect(res.totalFeedKg).toBeCloseTo(388.08, 5)
    expect(res.sacksNeeded).toBe(13)
    expect(res.shortageKg).toBeCloseTo(188.08, 5)
    expect(res.shortageSacks).toBe(7)
    expect(res.estimatedTotalCost).toBe(13 * 420000)
  })

  it('handles invalid inputs safely', () => {
    const res = calculateFeedRequirement({
      stockCount: 0,
      initialWeightG: 10,
      harvestWeightG: 5,
      survivalRatePct: 120,
      fcr: 1.2,
      bufferPct: 0,
      sackKg: 30,
      pricePerSack: 0,
      cycleDays: 0,
    })
    expect(res.valid).toBe(false)
    expect(res.totalFeedKg).toBe(0)
  })

  it('calculates phase breakdown rounding up to full sacks per pellet size', () => {
    const breakdown = calculatePhaseBreakdown(352.8, DEFAULT_FEED_PHASES)
    expect(breakdown.shareSum).toBe(100)
    expect(breakdown.items.length).toBe(3)
    expect(breakdown.totalSacks).toBeGreaterThanOrEqual(12)
    expect(breakdown.totalCost).toBeGreaterThan(0)
  })

  it('computes harvest date, revenue projection, and profit after feed and seed', () => {
    const res = calculateFeedRequirement({
      stockCount: 3000,
      initialWeightG: 10,
      harvestWeightG: 125,
      survivalRatePct: 90,
      fcr: 1.2,
      bufferPct: 0,
      sackKg: 30,
      pricePerSack: 420000,
      cycleDays: 90,
      startDate: '2026-01-01',
      sellPricePerKg: 22000,
      seedPricePerFish: 300,
    })

    expect(res.estimatedHarvestDate).toBe('2026-04-01')
    expect(res.targetSizePerKg).toBeCloseTo(8, 5)
    expect(res.estimatedRevenue).toBeCloseTo(337.5 * 22000, 2)
    expect(res.estimatedSeedCost).toBe(900000)
    expect(res.estimatedMarginPct).not.toBeNull()
  })

  it('estimates cultivation duration via SGR inverse formula', () => {
    // 10g -> 120g at SGR 3.5%/day: 100 * ln(12) / 3.5 = 70.99 -> 71 days
    expect(estimateDurationDaysBySgr(10, 120, 3.5)).toBe(71)
    // 3g -> 125g at SGR 4.0%/day: 100 * ln(125/3) / 4.0 = 93.24 -> 94 days
    expect(estimateDurationDaysBySgr(3, 125, 4.0)).toBe(94)
    expect(estimateDurationDaysBySgr(10, 5, 3.5)).toBeNull()
  })
})
