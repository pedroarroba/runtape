import { motion, useReducedMotion } from 'motion/react'
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { addMonths, fmtMedium, fmtMin, fmtMonth, fmtMonthShort, monthEnd, monthStart, range, weekday, weekStart, addDays } from '../lib/dates'
import type { Day } from '../lib/types'
import { Icon } from './Brand'
import { EASE } from './bits'

const nice = (max: number): number => {
  if (max <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(max))
  return [1, 2, 3, 4, 5, 6, 8, 10].map(m => m * p).find(v => v >= max)!
}
export interface Bar { key: string; label: string; title: string; value: number }

/** One measure over time. Every value is on hover, on focus and in the table below. */
export function Bars({ title, bars, format, goal, color = 'var(--violet)', height = 180, every, whole }: {
  title: string; bars: Bar[]; format: (n: number) => string; goal?: number; color?: string; height?: number; every?: number; whole?: boolean
}) {
  const [hot, setHot] = useState<number | null>(null)
  const still = useReducedMotion()
  const max = Math.max(goal ?? 0, ...bars.map(b => b.value))
  // Ticks land on whole hours for time, and on whole numbers for counts, also while a new account is empty.
  const top = format === fmtMin && max > 60 ? nice(max / 60) * 60 : whole ? Math.max(2, Math.ceil(max / 2) * 2) : nice(Math.max(max, 10))
  const step = every ?? Math.ceil(bars.length / 10)
  const h = hot !== null ? bars[hot] : null
  return (
    <figure className="chart">
      <figcaption><span>{title}</span><output className="mono">{h ? `${h.title}: ${format(h.value)}` : ''}</output></figcaption>
      <div className="plot" style={{ height }} onPointerLeave={() => setHot(null)}>
        {[1, 0.5, 0].map(t => <div key={t} className="grid-line" style={{ bottom: `${t * 100}%` }}><span className="mono">{format(top * t)}</span></div>)}
        {!!goal && <div className="goal-line" style={{ bottom: `${goal / top * 100}%` }}><span>Meta {format(goal)}</span></div>}
        <div className="bars">
          {bars.map((b, i) => (
            <div key={b.key} className="bar-slot" tabIndex={0} role="img" aria-label={`${b.title}: ${format(b.value)}`} onPointerEnter={() => setHot(i)} onFocus={() => setHot(i)} onBlur={() => setHot(null)}>
              <motion.i style={{ background: color }} data-hot={hot === i || undefined} initial={still ? false : { height: 0 }} animate={{ height: `${b.value / top * 100}%` }} transition={{ duration: 0.7, delay: still ? 0 : Math.min(i * 0.015, 0.35), ease: EASE }} />
            </div>
          ))}
        </div>
      </div>
      <div className="axis mono" aria-hidden="true">{bars.map((b, i) => <span key={b.key}>{(bars.length - 1 - i) % step === 0 ? b.label : ''}</span>)}</div>
      <details><summary>Ver como tabela</summary><div className="table-wrap"><table><tbody>{bars.map(b => <tr key={b.key}><th scope="row">{b.title}</th><td className="mono">{format(b.value)}</td></tr>)}</tbody></table></div></details>
    </figure>
  )
}

export function Ranks({ title, rows, format, color = 'var(--violet)', limit = 6 }: { title: string; rows: [string, number][]; format: (n: number) => string; color?: string; limit?: number }) {
  const max = Math.max(1, ...rows.map(r => r[1]))
  return (
    <figure className="chart ranks">
      <figcaption><span>{title}</span></figcaption>
      {rows.length ? <ul>{rows.slice(0, limit).map(([k, v]) => (
        <li key={k}><span>{k}</span><span className="mono">{format(v)}</span><i><motion.b style={{ background: color }} initial={{ scaleX: 0 }} animate={{ scaleX: v / max }} transition={{ duration: 0.7, ease: EASE }} /></i></li>
      ))}</ul> : <p className="quiet">Nenhum registro ainda.</p>}
    </figure>
  )
}

/** Month calendar. The caller decides what a day looks like. */
export function MonthGrid({ title, today, cell }: { title: string; today: Day; cell: (d: Day) => { style?: CSSProperties; mark?: ReactNode; label: string } | null }) {
  const [month, setMonth] = useState(monthStart(today))
  const [hot, setHot] = useState('')
  const pad = (weekday(month) + 6) % 7
  return (
    <figure className="chart month">
      <figcaption>
        <span>{title}</span>
        <span className="pager">
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mês anterior"><Icon name="left" size={16} /></button>
          <span className="mono">{fmtMonth(month)}</span>
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} disabled={month >= monthStart(today)} aria-label="Próximo mês"><Icon name="right" size={16} /></button>
        </span>
      </figcaption>
      <div className="month-grid" onPointerLeave={() => setHot('')}>
        {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(d => <span key={d} className="mono dow">{d}</span>)}
        {Array.from({ length: pad }, (_, i) => <span key={i} />)}
        {range(month, monthEnd(month)).map(d => {
          const c = d <= today ? cell(d) : null
          const text = `${fmtMedium(d)}: ${c?.label ?? 'sem registro'}`
          return <div key={d} className="day" data-today={d === today || undefined} data-future={d > today || undefined} style={c?.style} title={c ? text : undefined} tabIndex={c ? 0 : undefined} role={c ? 'img' : undefined} aria-label={c ? text : undefined}
            onPointerEnter={() => setHot(c ? text : '')} onFocus={() => setHot(c ? text : '')}><span className="mono">{Number(d.slice(8))}</span>{c?.mark}</div>
        })}
      </div>
      <output className="mono">{hot}</output>
    </figure>
  )
}

export const RAMP = {
  violet: ['#EADFFA', '#D2BEF1', '#B598E0', '#9874CE', '#6B47A3'],
}
export const shade = (ramp: string[], r: number) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.ceil(r * ramp.length) - 1))]

/** Names a month above its first column, unless the next month starts too close to fit both. */
export const monthLabel = (cols: Day[], i: number): string => {
  const m = (k: number) => cols[k]?.slice(5, 7)
  if (i > 0 && m(i) === m(i - 1)) return ''
  return i === 0 && cols.slice(1, 3).some((_, k) => m(k + 1) !== m(0)) ? '' : fmtMonthShort(cols[i])
}
/** Wide strips open at their latest day. */
export function useEndScroll() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (ref.current) ref.current.scrollLeft = 1e5 }, [])
  return ref
}

/** Weeks as columns, days as rows. */
export function Heat({ title, today, weeks = 26, value, label, note }: { title: string; today: Day; weeks?: number; value: (d: Day) => number | null; label: (d: Day) => string; note: string }) {
  const [hot, setHot] = useState('')
  const start = addDays(weekStart(today), -(weeks - 1) * 7), box = useEndScroll()
  const cols = Array.from({ length: weeks }, (_, i) => addDays(start, i * 7))
  return (
    <figure className="chart heat">
      <figcaption><span>{title}</span><output className="mono">{hot}</output></figcaption>
      <div className="heat-scroll" ref={box}><div className="heat-grid" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(11px, 1fr))` }} onPointerLeave={() => setHot('')} role="img" aria-label={`${title}. ${note}`}>
        {cols.map((c, i) => <span key={c} className="mono heat-month">{monthLabel(cols, i)}</span>)}
        {[0, 1, 2, 3, 4, 5, 6].flatMap(r => cols.map(c => {
          const d = addDays(c, r), v = d > today ? null : value(d)
          return <i key={d} data-future={d > today || undefined} style={v ? { background: v >= 1 ? 'var(--gold)' : shade(RAMP.violet, v) } : undefined} onPointerEnter={() => setHot(d > today ? '' : `${fmtMedium(d)}: ${label(d)}`)} />
        }))}
      </div></div>
      <p className="heat-key"><span>{note}</span><span className="mono">0%{RAMP.violet.map(c => <i key={c} style={{ background: c }} />)}<i style={{ background: 'var(--gold)' }} />100%</span></p>
    </figure>
  )
}
