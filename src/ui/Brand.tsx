import type { SVGProps } from 'react'

/** Drawn as one recording path: a U that loops like tape, a reel hub inside the A, and an E of three open tracks. */
export function Wordmark(p: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="-3 -3 260 46" fill="none" stroke="currentColor" strokeWidth="5.4" role="img" aria-label="RUNTAPE" {...p}>
      <path d="M0 42.7V3h13a10.2 10.2 0 0 1 0 20.4H0M12 23.4 25 42" />
      <path d="M38 .3V27a12.6 12.6 0 0 0 25.2 0V.3" />
      <path d="M77 42.7V4l24.4 35V.3" />
      <path d="M112 3h28.6M126.3 3v39.7" />
      <path d="M145.5 42.7 161 3.5l15.5 39.2" />
      <circle cx="161" cy="31.5" r="3.7" fill="currentColor" stroke="none" />
      <path d="M190 42.7V3h13a10.7 10.7 0 0 1 0 21.4h-13" />
      <path d="M226 3h27M226 21.5h27M226 40h27" />
    </svg>
  )
}
export function Mark(p: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="4 8 40 26" fill="none" stroke="currentColor" strokeWidth="3" role="img" aria-label="RUNTAPE" {...p}>
      <circle cx="17" cy="20" r="9.5" /><circle cx="35" cy="24.2" r="5.3" /><path d="M5.5 31h37" strokeLinecap="round" />
      <circle cx="17" cy="20" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  )
}

const PATHS = {
  today: 'M3 12a5 5 0 1 0 10 0 5 5 0 0 0-10 0M14.5 14a3 3 0 1 0 6 0 3 3 0 0 0-6 0M2 19h20',
  water: 'M5 4h14l-1.5 16h-11zM5.7 11c2-1.5 4 1.5 6.3 0s4.3 1.5 6.3 0',
  reading: 'M4 20V5h4v15M8 20V7h4v13M13 7.5l3.8-1 3.6 13.2-3.8 1zM2.5 20.5h19',
  training: 'M4 20v-5M9.3 20V9M14.7 20v-8M20 20V4',
  study: 'M4 5h16v14H4zM4 9.5h16M8 13h8M8 16h5',
  habits: 'M3 7h18v10H3zM7 12h.01M12 12h.01M17 12h.01',
  analytics: 'M3 18c4 0 4-10 8-10s4 6 10-3M3 21h18',
  journal: 'M6 3h13v18H6zM6 3v18M3.5 7H7M3.5 12H7M3.5 17H7M10.5 8h5M10.5 12h5',
  settings: 'M3 7h10M17 7h4M3 17h4M11 17h10M15 5v4M9 15v4',
  more: 'M4 8h16M4 16h16',
  plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6 6 18', left: 'M14.5 5.5 8 12l6.5 6.5', right: 'M9.5 5.5 16 12l-6.5 6.5',
  edit: 'M4 20h4L19.5 8.5l-4-4L4 16z', trash: 'M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13', check: 'M5 12.5 10 17.5 19.5 7',
} as const
export type IconName = keyof typeof PATHS
export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'habits' ? 1.6 : 1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />{name === 'habits' && <path d="M7 12h.01M12 12h.01M17 12h.01" strokeWidth="3" />}
  </svg>
)
