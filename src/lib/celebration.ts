import { QUOTES, type BookQuote } from './quotes'
import type { Day } from './types'

/** Remembers, on this device, which day was last celebrated and which quotations were already shown. */
interface Memory { day: Day; quote: number; seen: number[] }
const session = new Map<string, Memory>()
const key = (owner: string) => `runtape-celebration-${owner}`

const recall = (owner: string): Memory | null => {
  const held = session.get(owner)
  if (held || owner === 'demo') return held ?? null
  try { return JSON.parse(localStorage.getItem(key(owner)) ?? 'null') } catch { return null }
}
export const wasCelebrated = (owner: string, day: Day): boolean => recall(owner)?.day === day

/** The quotation of a day. It stays the same all day, and none comes back before all the others were shown. */
export function quoteFor(owner: string, day: Day, random = Math.random): BookQuote {
  const m = recall(owner)
  if (m?.day === day && QUOTES[m.quote]) return QUOTES[m.quote]
  let seen = (m?.seen ?? []).filter(i => i < QUOTES.length)
  if (seen.length >= QUOTES.length) seen = seen.slice(-1)
  const fresh = QUOTES.map((_, i) => i).filter(i => !seen.includes(i))
  const quote = fresh[Math.floor(random() * fresh.length)]
  const next: Memory = { day, quote, seen: [...seen, quote] }
  session.set(owner, next)
  if (owner !== 'demo') try { localStorage.setItem(key(owner), JSON.stringify(next)) } catch { /* private mode: kept for this visit */ }
  return QUOTES[quote]
}
