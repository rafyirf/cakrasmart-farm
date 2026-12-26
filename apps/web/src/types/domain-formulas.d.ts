declare module '@domain/formulas.mjs' {
  export function roundPondLiters(diameter: number, depth: number): number | null
  export function rectangularPondLiters(l: number, w: number, h: number): number | null
  export function abw(g: number, n: number): number | null
  export function population(input: {
    stocked?: number
    inbound?: number
    outbound?: number
    mortality?: number
    harvest?: number
    adjustment?: number
  }): number | null
  export function biomass(n: number, g: number): number | null
  export function sr(input: {
    alive: number
    harvested?: number
    externalOut?: number
    stocked: number
    externalIn?: number
  }): number | null
  export function fcr(input: {
    feed: number
    start: number
    end: number
    harvest?: number
    inbound?: number
    outbound?: number
  }): number | null
  export function adg(start: number, end: number, days: number): number | null
  export function sgr(start: number, end: number, days: number): number | null
  export function feedingDaily(kg: number, rate: number): number | null
  export function sizePerKg(g: number): number | null
  export function projectHarvest(n: number, survival: number, targetSize: number): number | null
  export function hpp(cost: number, kg: number): number | null
  export function margin(profit: number, revenue: number): number | null
  export function roi(profit: number, cost: number): number | null
  export function issueMWA(qtyMicro: bigint, valueCents: bigint, issueMicro: bigint): {
    remainingQty: bigint
    remainingValue: bigint
    cost: bigint
  }
  export function allocateCents(total: bigint, weights: bigint[]): bigint[]
}
