import type { Clock, Day } from './types'

const pad = (n: number) => String(n).padStart(2, '0')
export const toDay = (d: Date): Day => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = (): Day => toDay(new Date())
export const nowClock = (): Clock => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }
/** Noon keeps date arithmetic clear of daylight-saving jumps. */
export const parse = (day: Day): Date => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12) }
export const addDays = (day: Day, n: number): Day => { const d = parse(day); d.setDate(d.getDate() + n); return toDay(d) }
export const diffDays = (a: Day, b: Day): number => Math.round((parse(a).getTime() - parse(b).getTime()) / 864e5)
export const weekday = (day: Day): number => parse(day).getDay()
/** Weeks start on Monday. */
export const weekStart = (day: Day): Day => addDays(day, -((weekday(day) + 6) % 7))
export const monthStart = (day: Day): Day => day.slice(0, 8) + '01'
export const addMonths = (day: Day, n: number): Day => { const d = parse(monthStart(day)); d.setMonth(d.getMonth() + n); return toDay(d) }
export const monthEnd = (day: Day): Day => addDays(addMonths(day, 1), -1)
export const range = (from: Day, to: Day): Day[] => {
  const out: Day[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}
const f = (o: Intl.DateTimeFormatOptions) => { const x = new Intl.DateTimeFormat('pt-BR', o); return (day: Day) => x.format(parse(day)).replace('.', '') }
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
export const fmtMonthShort = f({ month: 'short' })
const longDate = f({ day: 'numeric', month: 'long', year: 'numeric' })
const weekdayLong = f({ weekday: 'long' }), weekdayShort = f({ weekday: 'short' }), monthLong = f({ month: 'long', year: 'numeric' })
export const fmtDate = longDate
export const fmtLong = (day: Day): string => cap(`${weekdayLong(day)}, ${longDate(day)}`)
export const fmtShort = (day: Day): string => `${Number(day.slice(8))} ${fmtMonthShort(day)}`
export const fmtMedium = (day: Day): string => day.split('-').reverse().join('/')
export const fmtWeekday = (day: Day): string => cap(weekdayShort(day))
export const fmtWeekdayLong = (day: Day): string => cap(weekdayLong(day))
export const fmtMonth = (day: Day): string => cap(monthLong(day))
export const relDay = (day: Day, now: Day): string => {
  const n = diffDays(now, day)
  return n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : n > 1 && n < 7 ? fmtWeekdayLong(day) : fmtMedium(day)
}
export const minutesOf = (c: Clock): number => { const [h, m] = c.split(':').map(Number); return h * 60 + m }
export const fmtMin = (min: number): string => {
  const m = Math.round(min)
  if (m < 60) return `${m}\u00a0min`
  return m % 60 ? `${Math.floor(m / 60)}\u00a0h\u00a0${pad(m % 60)}` : `${m / 60}\u00a0h`
}
export const fmtLitres = (ml: number): string => `${dec(ml / 1000, ml % 100 ? 2 : 1)}\u00a0L`
export const num = (n: number, digits = 0): string => n.toLocaleString('pt-BR', { maximumFractionDigits: digits })
/** A number with a fixed count of decimals, written with a comma. */
export const dec = (n: number, digits: number): string => n.toFixed(digits).replace('.', ',')
export const plural = (n: number, one: string, many = one + 's'): string => `${num(n)} ${n === 1 ? one : many}`
export const uid = (): string => crypto.randomUUID?.() ??
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16))
