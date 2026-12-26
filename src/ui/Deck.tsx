import { AnimatePresence, motion, useAnimationFrame, useReducedMotion, useSpring } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { minutesOf } from '../lib/dates'
import type { Entry } from '../lib/entries'
import { Counter } from './bits'

const TRACKS = ['water', 'reading', 'training', 'study', 'habits'] as const
const NAMES = { water: 'Água', reading: 'Leitura', training: 'Treino', study: 'Estudo', habits: 'Hábitos' }

/**
 * The signature of the app. The day is a reel of tape: what is still to do sits on the left reel and what is
 * done winds onto the right one. Between them the tape runs past a 24-hour head, one track per kind of activity.
 */
export function Deck({ progress, pulse, entries, clock, note }: { progress: number | null; pulse: number; entries: Entry[]; clock: string; note: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(900)
  const still = useReducedMotion()
  const p = useSpring(still ? progress ?? 0 : 0, { stiffness: 38, damping: 15 })
  const boost = useRef(0)
  const angle = useRef(0)
  const parts = useRef<Record<string, SVGElement | null>>({})
  const set = (k: string) => (el: SVGElement | null) => { parts.current[k] = el }

  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(box.current!)
    return () => ro.disconnect()
  }, [])
  useEffect(() => { still ? p.jump(progress ?? 0) : p.set(progress ?? 0) }, [progress, still, p])
  const seen = useRef(pulse)
  useEffect(() => { if (pulse !== seen.current) { seen.current = pulse; boost.current = 620 } }, [pulse])

  const R = Math.max(52, Math.min(118, w * 0.145)), hub = R * 0.3, H = R * 2 + 46
  const cy = R + 16, xl = R + Math.max(14, w * 0.035), xr = w - xl

  const draw = () => {
    const v = Math.max(0, Math.min(1, p.get()))
    // Tape keeps its area as it moves from one reel to the other.
    const full = R * 0.93
    const rad = (t: number) => Math.sqrt(hub * hub * 1.25 + (full * full - hub * hub * 1.25) * t)
    const rl = rad(1 - v), rr = rad(v)
    const tangent = (cx: number, r: number, side: -1 | 1) => {
      const px = side < 0 ? 10 : w - 10, py = H - 4
      const d = Math.hypot(px - cx, py - cy), th = Math.atan2(py - cy, px - cx), a = Math.acos(Math.min(1, r / d))
      const t = side < 0 ? th + a : th - a
      return `M${cx + r * Math.cos(t)} ${cy + r * Math.sin(t)}L${px} ${py}V${H + 6}`
    }
    const q = parts.current
    q.wl?.setAttribute('r', String(rl)); q.wr?.setAttribute('r', String(rr))
    for (let i = 1; i < 4; i++) {
      q[`l${i}`]?.setAttribute('r', String(hub + (rl - hub) * i / 4)); q[`r${i}`]?.setAttribute('r', String(hub + (rr - hub) * i / 4))
    }
    q.tl?.setAttribute('d', tangent(xl, rl, -1)); q.tr?.setAttribute('d', tangent(xr, rr, 1))
    // The fuller reel turns more slowly, as on a real deck.
    q.hl?.setAttribute('transform', `rotate(${angle.current * R / rl} ${xl} ${cy})`)
    q.hr?.setAttribute('transform', `rotate(${angle.current * R / rr} ${xr} ${cy})`)
  }
  useLayoutEffect(draw)
  useAnimationFrame((_, dt) => {
    if (still) { if (p.isAnimating()) draw(); return }
    const s = Math.min(dt, 60) / 1000
    // Idle: one turn a minute, like a second hand. A new record runs the tape, then it settles.
    angle.current += (6 + boost.current) * s
    boost.current *= Math.exp(-1.7 * s)
    draw()
  })

  const reel = (cx: number, k: 'l' | 'r') => (
    <g>
      <circle cx={cx} cy={cy} r={R} className="reel-rim" />
      <circle ref={set(`w${k}`)} cx={cx} cy={cy} className="reel-tape" />
      {[1, 2, 3].map(i => <circle key={i} ref={set(`${k}${i}`)} cx={cx} cy={cy} className="reel-groove" />)}
      <g ref={set(`h${k}`)}>
        <circle cx={cx} cy={cy} r={hub} className="reel-hub" />
        {[0, 120, 240].map(a => <path key={a} transform={`rotate(${a} ${cx} ${cy})`} d={`M${cx} ${cy - hub * 0.38}V${cy - hub}`} className="reel-spoke" style={{ strokeWidth: hub * 0.24 }} />)}
        <circle cx={cx} cy={cy} r={hub * 0.3} className="reel-pin" />
      </g>
    </g>
  )
  const now = minutesOf(clock) / 14.4
  const complete = progress !== null && progress >= 0.9999
  return (
    <section className="deck" aria-label="Progresso do dia">
      <div ref={box} className="deck-reels" style={{ height: H + 6 }}>
        <svg width={w} height={H + 6} aria-hidden="true">
          {reel(xl, 'l')}{reel(xr, 'r')}
          <path ref={set('tl')} className="tape-line" /><path ref={set('tr')} className="tape-line" />
        </svg>
        <div className="deck-read">
          <p className="deck-pct">{progress === null ? <span>–</span> : <><Counter value={progress * 100} /><small>%</small></>}</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={note} className="deck-note" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3 }}>{note}</motion.p>
          </AnimatePresence>
        </div>
      </div>
      <div className="day-tape" data-complete={complete || undefined}>
        {TRACKS.map(t => (
          <div key={t} className="track" data-kind={t}>
            <span>{NAMES[t]}</span>
            <AnimatePresence>
              {entries.filter(e => e.kind === t).map(e => (
                <motion.i key={e.id} title={`${e.at} ${e.text}`} style={{ left: `${minutesOf(e.at) / 14.4}%`, width: e.minutes ? `max(5px, ${Math.min(e.minutes, 1440 - minutesOf(e.at)) / 14.4}%)` : 5 }}
                  initial={still ? false : { scaleY: 0, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }} exit={{ scaleY: 0, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 20 }} />
              ))}
            </AnimatePresence>
          </div>
        ))}
        <div className="head" style={{ left: `${now}%` }} />
      </div>
      <div className="hours mono" aria-hidden="true">
        {[0, 6, 12, 18, 24].map(h => <span key={h} data-near={Math.abs(h / 0.24 - now) < 7 || undefined} style={{ left: `${h / 0.24}%` }}>{String(h).padStart(2, '0')}</span>)}
        <b style={{ left: `clamp(2ch, ${now}%, 100% - 2ch)` }}>{clock}</b>
      </div>
    </section>
  )
}
