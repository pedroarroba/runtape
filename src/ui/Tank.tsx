import { useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'

/** Water whose level is the day's total. New water raises it and unsettles the surface for a moment. */
export function Tank({ level, tone = 'full' }: { level: number; tone?: 'full' | 'card' }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const target = useRef(level)
  const still = useReducedMotion()
  const wake = useRef(() => {})
  const stir = useRef(0)
  const ring = useRef(-1)
  useEffect(() => {
    if (level > target.current) stir.current = 1
    if (level >= 1 && target.current < 1) ring.current = 0
    target.current = level; wake.current()
  }, [level])
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!
    let w = 0, h = 0, cur = still ? target.current : 0, vel = 0, raf = 0, last = 0, t = 0, visible = true
    const surface = (x: number, k: number, a: number) => Math.sin(x * 0.011 * k + t * 0.9 * k) * a + Math.sin(x * 0.023 * k - t * 1.3) * a * 0.45
    const paint = () => {
      g.clearRect(0, 0, w, h)
      const amp = (tone === 'card' ? 2.5 : 5) + stir.current * (tone === 'card' ? 5 : 13)
      const y0 = h - Math.min(1, cur) * h * (tone === 'card' ? 0.9 : 0.86)
      if (cur < 0.003) return
      const layer = (k: number, a: number, dy: number, fill: string) => {
        g.beginPath(); g.moveTo(0, h)
        for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, y0 + dy + surface(x, k, a))
        g.lineTo(w, h); g.closePath(); g.fillStyle = fill; g.fill()
      }
      layer(0.8, amp * 1.15, -5, 'rgba(181,152,224,.38)')
      layer(1, amp, 3, '#CDB6EF')
      g.save(); g.clip()
      // Light falling through the surface.
      g.fillStyle = 'rgba(255,255,255,.16)'
      for (let i = 0; i < 4; i++) {
        const x = w * (0.12 + i * 0.27) + Math.sin(t * 0.35 + i * 2) * 26, s = 16 + i * 9
        g.beginPath(); g.moveTo(x, y0); g.lineTo(x + s, y0); g.lineTo(x + s * 2.6 + 50, h); g.lineTo(x + 50, h); g.fill()
      }
      if (ring.current >= 0) for (let i = 0; i < 3; i++) {
        const q = ring.current - i * 0.16
        if (q > 0 && q < 1) { g.beginPath(); g.ellipse(w / 2, y0 + 14, q * w * 0.6, q * 38, 0, 0, 7); g.strokeStyle = `rgba(255,255,255,${(1 - q) * 0.9})`; g.lineWidth = 2; g.stroke() }
      }
      g.restore()
      g.beginPath()
      for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, y0 + 3 + surface(x, 1, amp))
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.5; g.stroke()
    }
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; t += dt
      vel += ((target.current - cur) * 22 - vel * 7) * dt; cur += vel * dt
      stir.current *= Math.exp(-1.1 * dt)
      if (ring.current >= 0) { ring.current += dt / 1.8; if (ring.current > 1.5) ring.current = -1 }
      paint(); raf = visible ? requestAnimationFrame(frame) : 0
    }
    const size = () => {
      const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio)
      w = r.width; h = r.height; c.width = w * d; c.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); paint()
    }
    const ro = new ResizeObserver(size); ro.observe(c)
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf && !still) { last = performance.now(); raf = requestAnimationFrame(frame) } }); io.observe(c)
    wake.current = () => { if (still) { cur = target.current; stir.current = 0; ring.current = -1; paint() } }
    return () => { cancelAnimationFrame(raf); visible = false; ro.disconnect(); io.disconnect() }
  }, [still, tone])
  return <canvas ref={ref} className="tank" aria-hidden="true" />
}
