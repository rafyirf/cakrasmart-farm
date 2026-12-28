/**
 * Pure feed requirement calculator tailored for Indonesian catfish (lele) aquaculture.
 * Separates the theoretical baseline (reference formula) from field-adjusted reality
 * (buffer/waste, phase breakdown by pellet size, rounding up to full sacks, and cost).
 */

export interface FeedPhaseInput {
  id: string
  label: string
  sharePct: number
  sackKg: number
  pricePerSack: number
}

export interface FeedCalcInput {
  stockCount: number
  initialWeightG: number
  harvestWeightG: number
  survivalRatePct: number
  fcr: number
  bufferPct: number
  sackKg: number
  pricePerSack: number
  cycleDays: number
  currentStockKg?: number
  startDate?: string
  sellPricePerKg?: number
  seedPricePerFish?: number
}

export interface FeedPhaseResult {
  id: string
  label: string
  sharePct: number
  sackKg: number
  kg: number
  sacks: number
  estimatedCost: number
}

export interface FeedCalcResult {
  valid: boolean
  survivingFish: number
  initialBiomassKg: number
  targetHarvestBiomassKg: number
  netGainKg: number
  baseFeedKg: number
  bufferFeedKg: number
  totalFeedKg: number
  sacksNeeded: number
  purchasedKg: number
  shortageKg: number
  shortageSacks: number
  dailyAvgKg: number | null
  estimatedTotalCost: number
  feedCostPerKgHarvest: number | null
  estimatedHarvestDate: string | null
  targetSizePerKg: number | null
  impliedAdgGPerDay: number | null
  estimatedRevenue: number
  estimatedSeedCost: number
  estimatedProfit: number
  estimatedMarginPct: number | null
}

export const DEFAULT_FEED_PHASES: FeedPhaseInput[] = [
  { id: 'starter', label: 'Pelet -1 (Awal)', sharePct: 15, sackKg: 20, pricePerSack: 300000 },
  { id: 'grower', label: 'Pelet -2 (Tumbuh)', sharePct: 35, sackKg: 30, pricePerSack: 420500 },
  { id: 'finisher', label: 'Pelet -3 (Panen)', sharePct: 50, sackKg: 30, pricePerSack: 415500 },
]

/**
 * Calculates realistic cultivation duration (days) using the Specific Growth Rate (SGR)
 * inverse formula from PRD §6: days = 100 * ln(W_harvest / W_initial) / SGR.
 * Default SGR 3.5%/day reflects typical catfish (lele) grow-out average.
 */
export function estimateDurationDaysBySgr(
  initialWeightG: number,
  harvestWeightG: number,
  sgrPctPerDay = 3.5,
): number | null {
  if (
    !Number.isFinite(initialWeightG) || initialWeightG <= 0 ||
    !Number.isFinite(harvestWeightG) || harvestWeightG <= initialWeightG ||
    !Number.isFinite(sgrPctPerDay) || sgrPctPerDay <= 0
  ) {
    return null
  }
  const days = (100 * Math.log(harvestWeightG / initialWeightG)) / sgrPctPerDay
  return Math.max(1, Math.ceil(days))
}

export function calculateFeedRequirement(input: FeedCalcInput): FeedCalcResult {
  const zero: FeedCalcResult = {
    valid: false,
    survivingFish: 0,
    initialBiomassKg: 0,
    targetHarvestBiomassKg: 0,
    netGainKg: 0,
    baseFeedKg: 0,
    bufferFeedKg: 0,
    totalFeedKg: 0,
    sacksNeeded: 0,
    purchasedKg: 0,
    shortageKg: 0,
    shortageSacks: 0,
    dailyAvgKg: null,
    estimatedTotalCost: 0,
    feedCostPerKgHarvest: null,
    estimatedHarvestDate: null,
    targetSizePerKg: null,
    impliedAdgGPerDay: null,
    estimatedRevenue: 0,
    estimatedSeedCost: 0,
    estimatedProfit: 0,
    estimatedMarginPct: null,
  }

  const {
    stockCount,
    initialWeightG,
    harvestWeightG,
    survivalRatePct,
    fcr,
    bufferPct,
    sackKg,
    pricePerSack,
    cycleDays,
    currentStockKg = 0,
    startDate,
    sellPricePerKg = 0,
    seedPricePerFish = 0,
  } = input

  if (
    !Number.isFinite(stockCount) || stockCount <= 0 ||
    !Number.isFinite(initialWeightG) || initialWeightG <= 0 ||
    !Number.isFinite(harvestWeightG) || harvestWeightG <= initialWeightG ||
    !Number.isFinite(survivalRatePct) || survivalRatePct <= 0 || survivalRatePct > 100 ||
    !Number.isFinite(fcr) || fcr <= 0 ||
    !Number.isFinite(sackKg) || sackKg <= 0
  ) {
    return zero
  }

  const safeBuffer = Number.isFinite(bufferPct) && bufferPct >= 0 ? bufferPct : 0
  const safePrice = Number.isFinite(pricePerSack) && pricePerSack >= 0 ? pricePerSack : 0
  const safeStock = Number.isFinite(currentStockKg) && currentStockKg >= 0 ? currentStockKg : 0
  const safeSellPrice = Number.isFinite(sellPricePerKg) && sellPricePerKg >= 0 ? sellPricePerKg : 0
  const safeSeedPrice = Number.isFinite(seedPricePerFish) && seedPricePerFish >= 0 ? seedPricePerFish : 0

  const survivingFish = stockCount * (survivalRatePct / 100)
  const initialBiomassKg = (stockCount * initialWeightG) / 1000
  const targetHarvestBiomassKg = (survivingFish * harvestWeightG) / 1000
  const netGainKg = Math.max(0, targetHarvestBiomassKg - initialBiomassKg)
  const baseFeedKg = netGainKg * fcr
  const bufferFeedKg = baseFeedKg * (safeBuffer / 100)
  const totalFeedKg = baseFeedKg + bufferFeedKg

  const sacksNeeded = Math.ceil(totalFeedKg / sackKg)
  const purchasedKg = sacksNeeded * sackKg
  const shortageKg = Math.max(0, totalFeedKg - safeStock)
  const shortageSacks = Math.ceil(shortageKg / sackKg)
  const dailyAvgKg = Number.isFinite(cycleDays) && cycleDays > 0 ? totalFeedKg / cycleDays : null
  const estimatedTotalCost = sacksNeeded * safePrice
  const feedCostPerKgHarvest =
    targetHarvestBiomassKg > 0 && estimatedTotalCost > 0
      ? estimatedTotalCost / targetHarvestBiomassKg
      : null

  let estimatedHarvestDate: string | null = null
  if (startDate && Number.isFinite(cycleDays) && cycleDays > 0) {
    const start = new Date(`${startDate}T00:00:00Z`)
    if (!Number.isNaN(start.getTime())) {
      start.setUTCDate(start.getUTCDate() + Math.round(cycleDays))
      estimatedHarvestDate = start.toISOString().slice(0, 10)
    }
  }

  const targetSizePerKg = harvestWeightG > 0 ? 1000 / harvestWeightG : null
  const impliedAdgGPerDay =
    Number.isFinite(cycleDays) && cycleDays > 0
      ? (harvestWeightG - initialWeightG) / cycleDays
      : null
  const estimatedRevenue = targetHarvestBiomassKg * safeSellPrice
  const estimatedSeedCost = stockCount * safeSeedPrice
  const estimatedProfit = estimatedRevenue - estimatedTotalCost - estimatedSeedCost
  const estimatedMarginPct =
    estimatedRevenue > 0 ? (estimatedProfit / estimatedRevenue) * 100 : null

  return {
    valid: true,
    survivingFish: Math.round(survivingFish),
    initialBiomassKg,
    targetHarvestBiomassKg,
    netGainKg,
    baseFeedKg,
    bufferFeedKg,
    totalFeedKg,
    sacksNeeded,
    purchasedKg,
    shortageKg,
    shortageSacks,
    dailyAvgKg,
    estimatedTotalCost,
    feedCostPerKgHarvest,
    estimatedHarvestDate,
    targetSizePerKg,
    impliedAdgGPerDay,
    estimatedRevenue,
    estimatedSeedCost,
    estimatedProfit,
    estimatedMarginPct,
  }
}

export function calculatePhaseBreakdown(
  totalFeedKg: number,
  phases: FeedPhaseInput[],
): { items: FeedPhaseResult[]; totalSacks: number; totalCost: number; shareSum: number } {
  const shareSum = phases.reduce((sum, p) => sum + (Number.isFinite(p.sharePct) ? p.sharePct : 0), 0)
  if (!Number.isFinite(totalFeedKg) || totalFeedKg <= 0 || shareSum <= 0) {
    return { items: [], totalSacks: 0, totalCost: 0, shareSum }
  }

  const items: FeedPhaseResult[] = phases.map((p) => {
    const share = Math.max(0, Number.isFinite(p.sharePct) ? p.sharePct : 0)
    const sack = p.sackKg > 0 ? p.sackKg : 30
    const price = p.pricePerSack >= 0 ? p.pricePerSack : 0
    const kg = totalFeedKg * (share / shareSum)
    const sacks = Math.ceil(kg / sack)
    return {
      id: p.id,
      label: p.label,
      sharePct: share,
      sackKg: sack,
      kg,
      sacks,
      estimatedCost: sacks * price,
    }
  })

  return {
    items,
    totalSacks: items.reduce((s, i) => s + i.sacks, 0),
    totalCost: items.reduce((s, i) => s + i.estimatedCost, 0),
    shareSum,
  }
}
