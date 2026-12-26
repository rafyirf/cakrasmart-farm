import { describe, it, expect } from 'vitest'
import { csvCell, formatIDR, formatNumber, formatLiters } from '../useFormatting'

describe('useFormatting', () => {
  it('formats IDR values and handles null safely', () => {
    expect(formatIDR(null)).toBe('—')
    expect(formatIDR(undefined)).toBe('—')
    expect(formatIDR(18500000)).toContain('18.500.000')
  })

  it('formats numbers and liters with Indonesian locale', () => {
    expect(formatNumber(null)).toBe('—')
    expect(formatNumber(12.5, 1)).toBe('12,5')
    expect(formatLiters(5654.87)).toBe('5.655 L')
  })

  it('escapes CSV cells containing quotes, commas, or newlines', () => {
    expect(csvCell('normal')).toBe('normal')
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell(null)).toBe('')
  })
})
