import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { quoteFor, wasCelebrated } from '../lib/celebration'
import { fmtLong } from '../lib/dates'
import { dayProgress } from '../lib/metrics'
import { useStore } from '../lib/store'
import type { Day } from '../lib/types'
import { EASE } from './bits'
import { Mark } from './Brand'

const COLORS = ['#9874CE', '#C9B0EE', '#D8B849', '#F9E9A9', '#7650B0']

/** Small dots, petals and arcs that rise from the centre and drift down. Drawn on one canvas, for a few seconds. */
function Particles() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, d = Math.min(2, devicePixelRatio), w = c.clientWidth, h = c.clientHeight
    c.width = w * d; c.height = h * d; g.scale(d, d)
    const reach = Math.min(w, h) * 0.95 + 160
    const bits = Array.from({ length: w < 700 ? 54 : 84 }, (_, i) => {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.7, v = reach * (0.45 + Math.random() * 0.75)
      return { vx: Math.cos(a) * v * (w > h ? 1.35 : 0.8), vy: Math.sin(a) * v, r: 2.5 + Math.random() * 5, kind: i % 3, color: COLORS[i % COLORS.length], turn: Math.random() * 6, spin: (Math.random() - 0.5) * 4, wait: Math.random() * 0.45, life: 3 + Math.random() * 1.6, sway: Math.random() * 6 }
    })
    let raf = 0, start = 0
    const frame = (now: number) => {
      start ||= now
      const t = (now - start) / 1000; let alive = false
      g.clearRect(0, 0, w, h)
      for (const b of bits) {
        const q = t - b.wait
        if (q < 0) { alive = true; continue }
        if (q > b.life) continue
        alive = true
        const out = (1 - Math.exp(-2.4 * q)) / 2.4
        const x = w / 2 + b.vx * out * 1.6 + Math.sin(q * 1.4 + b.sway) * 14, y = h * 0.42 + b.vy * out * 1.6 + 26 * q * q
        g.save(); g.translate(x, y); g.rotate(b.turn + b.spin * q)
        g.globalAlpha = Math.min(1, q * 6) * Math.min(1, (b.life - q) * 1.2)
        g.fillStyle = g.strokeStyle = b.color
        g.beginPath()
        if (b.kind === 0) { g.arc(0, 0, b.r * 0.7, 0, 7); g.fill() }
        else if (b.kind === 1) { g.ellipse(0, 0, b.r * 1.5, b.r * 0.62, 0, 0, 7); g.fill() }
        else { g.lineWidth = 2; g.lineCap = 'round'; g.arc(0, 0, b.r * 1.5, 0, 2.6); g.stroke() }
        g.restore()
      }
      if (alive) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={ref} className="party-bits" aria-hidden="true" />
}

function Party({ day }: { day: Day }) {
  const { data, profile, owner, endParty } = useStore()
  const ref = useRef<HTMLDialogElement>(null), still = useReducedMotion()
  const [quote] = useState(() => quoteFor(owner, day))
  const [total] = useState(() => dayProgress(data, day).total)
  // Before the particles measure their canvas.
  useLayoutEffect(() => { const d = ref.current; if (d && !d.open) d.showModal() }, [])
  const rise = (i: number) => ({ initial: { opacity: 0, y: still ? 0 : 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay: still ? 0 : 0.35 + i * 0.13, ease: EASE } })
  const name = profile.name.trim().split(' ')[0]
  return (
    <motion.dialog ref={ref} className="party" aria-labelledby="party-title" onCancel={e => { e.preventDefault(); endParty() }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
      <svg className="party-lanes" viewBox="-400 -400 800 800" fill="none" aria-hidden="true">
        {[150, 205, 260, 315, 370].map((r, i) => <motion.circle key={r} r={r} stroke={i === 1 ? '#D8B849' : '#9874CE'} strokeWidth={i === 1 ? 3 : 1.6} strokeLinecap="round" initial={{ pathLength: still ? 1 : 0, opacity: 0, rotate: -90 }} animate={{ pathLength: 1, opacity: 0.55 - i * 0.09, rotate: still ? -90 : -90 + (i % 2 ? 40 : -40) }} transition={{ duration: still ? 0 : 1.5, delay: still ? 0 : i * 0.1, ease: EASE }} />)}
      </svg>
      {!still && <Particles />}
      <motion.div className="party-body" exit={still ? { opacity: 0 } : { opacity: 0, y: -18, scale: 0.98 }} transition={{ duration: 0.35, ease: EASE }}>
        <motion.span className="party-mark" initial={still ? { opacity: 0 } : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={still ? { duration: 0.2 } : { type: 'spring', stiffness: 190, damping: 15, delay: 0.12 }}><Mark /></motion.span>
        <motion.h2 id="party-title" {...rise(0)}>Parabéns{name && `, ${name}`}!</motion.h2>
        <motion.p className="party-lead" {...rise(1)}>{total === 1 ? 'A meta do dia está concluída.' : `As ${total} metas do dia estão concluídas.`}<small>{fmtLong(day)}</small></motion.p>
        <motion.figure {...rise(2)}><blockquote>{quote.text}</blockquote><figcaption><b>{quote.author}</b><cite>{quote.book}</cite><small>Tradução livre</small></figcaption></motion.figure>
        <motion.div {...rise(3)}><button className="btn" autoFocus onClick={endParty}>Continuar</button></motion.div>
      </motion.div>
    </motion.dialog>
  )
}

/** Waits for the bar to fill and for any open form to close, so the moment never covers something in progress. */
export function Celebration() {
  const { party, owner } = useStore()
  const [open, setOpen] = useState<Day | null>(null)
  useEffect(() => {
    if (!party) { setOpen(null); return }
    let id = 0
    const look = () => { if (document.querySelector('dialog.sheet[open]')) id = window.setTimeout(look, 250); else setOpen(party) }
    id = window.setTimeout(look, wasCelebrated(owner, party) ? 0 : 900)
    return () => clearTimeout(id)
  }, [party, owner])
  return <AnimatePresence>{open && <Party key={open} day={open} />}</AnimatePresence>
}
