import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'

/** Concentric lanes of a track bend. The same shape as the mark, at the size of a room. */
export const Lanes = ({ n = 5, className }: { n?: number; className?: string }) => (
  <svg className={className} viewBox="0 0 600 400" fill="none" stroke="currentColor" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
    {Array.from({ length: n }, (_, i) => { const r = 190 - i * 34; return <path key={i} d={`M620 ${200 - r}H220a${r} ${r} 0 0 0 0 ${r * 2}h400`} /> })}
  </svg>
)

/** Sits behind every page: two organic shapes, a set of lanes and a grain. Still, painted once, and moved only by scrolling. */
export function Backdrop() {
  const still = useReducedMotion()
  const { scrollY } = useScroll()
  const near = useTransform(scrollY, y => still ? 0 : y * -0.1), far = useTransform(scrollY, y => still ? 0 : y * -0.04)
  return (
    <div className="backdrop" aria-hidden="true">
      <motion.svg style={{ y: far }} className="blob one" viewBox="0 0 600 560">
        <defs><linearGradient id="b1" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#E9DDFB" /><stop offset="1" stopColor="#E9DDFB" stopOpacity="0.15" /></linearGradient></defs>
        <path fill="url(#b1)" d="M318 18c98-20 214 22 250 118 34 92-30 158-44 238-16 92-88 176-196 170-94-6-122-86-196-132C62 368-6 316 14 218 32 130 118 132 182 92c46-28 80-62 136-74z" />
      </motion.svg>
      <motion.svg style={{ y: near }} className="blob two" viewBox="0 0 600 560">
        <defs><linearGradient id="b2" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#F9E9A9" stopOpacity="0.75" /><stop offset="1" stopColor="#F9E9A9" stopOpacity="0.05" /></linearGradient></defs>
        <path fill="url(#b2)" d="M120 96C196 8 330-14 424 46c84 54 62 138 108 218 46 82 62 178-18 236-88 64-180 8-280 24-88 14-176-4-208-88-34-90 32-146 34-224 2-48 28-80 60-116z" />
      </motion.svg>
      <motion.div style={{ y: near }} className="back-lanes"><Lanes /></motion.div>
    </div>
  )
}
