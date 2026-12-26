import { describe, expect, it } from 'vitest'
import { quoteFor, wasCelebrated } from './celebration'
import { QUOTES } from './quotes'

describe('celebration', () => {
  it('keeps one quotation a day, and shows all of them before any comes back', () => {
    const day = (i: number) => `2026-05-${String(i + 1).padStart(2, '0')}`
    expect(wasCelebrated('me', day(0))).toBe(false)
    const seen = QUOTES.map((_, i) => { const q = quoteFor('me', day(i)); expect(quoteFor('me', day(i))).toBe(q); return q })
    expect(new Set(seen).size).toBe(QUOTES.length)
    expect(quoteFor('me', day(QUOTES.length))).not.toBe(seen[seen.length - 1])
    expect(wasCelebrated('me', day(QUOTES.length))).toBe(true); expect(wasCelebrated('someone else', day(QUOTES.length))).toBe(false)
  })
})
