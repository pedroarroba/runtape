import type { SVGProps } from 'react'

/** The letters are drawn as lanes of one width. The dot in the A is the runner of the mark. */
export function Wordmark(p: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="-3 -3 260 46" fill="none" stroke="currentColor" strokeWidth="5.6" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="RUNTAPE" {...p}>
      <path d="M0 40V3h13a10.2 10.2 0 0 1 0 20.4H0M12 23.4 24 40" />
      <path d="M38 3v24a12.6 12.6 0 0 0 25.2 0V3" />
      <path d="M77 40V4l24.4 35V3" />
      <path d="M113 3h27M126.5 3v37" />
      <path d="M146.5 40 161 3.5l14.5 36.5" />
      <circle cx="161" cy="31" r="4.4" fill="var(--runner, currentColor)" stroke="none" />
      <path d="M190 40V3h13a10.7 10.7 0 0 1 0 21.4h-13" />
      <path d="M226 3h26M226 21.5h22M226 40h26" />
    </svg>
  )
}
/** The bend of a running track: out, around and back, with the runner on the outer lane. */
export function Mark(p: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="2 4 44 40" fill="none" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" role="img" aria-label="RUNTAPE" {...p}>
      <path d="M31 8H22a16 16 0 0 0 0 32h20M42 17.5H22a6.5 6.5 0 0 0 0 13h20" />
      <circle cx="40.5" cy="8" r="4.2" fill="var(--runner, currentColor)" stroke="none" />
    </svg>
  )
}

const PATHS = {
  today: 'M3.5 18.5a8.5 8.5 0 0 1 17 0M8 18.5a4 4 0 0 1 8 0M2 18.5h1.5M20.5 18.5H22M12 4.5V6',
  water: 'M12 3.5s6 6.3 6 10.5a6 6 0 0 1-12 0C6 9.8 12 3.5 12 3.5zM9.3 14.5a2.7 2.7 0 0 0 2.2 2.6',
  reading: 'M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13',
  training: 'M7 7v10M17 7v10M7 12h10M3.8 9.5v5M20.2 9.5v5',
  study: 'M2.5 9.5 12 5l9.5 4.5L12 14zM6.5 11.6V16c3 2.3 8 2.3 11 0v-4.4',
  habits: 'M4 7.5 5.7 9.2 9 5.7M4 16.5l1.7 1.7L9 14.7M13 7.5h7M13 16.5h7',
  analytics: 'M5 19v-5M12 19V5M19 19v-9',
  journal: 'M6 3.5h11a2 2 0 0 1 2 2V20.5H7a1.5 1.5 0 0 1-1.5-1.5V5M9.5 8.5h5.5M9.5 12.5h5.5',
  settings: 'M3 7h10M17 7h4M3 17h4M11 17h10M15 5v4M9 15v4',
  more: 'M4 8h16M4 16h16',
  plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6 6 18', left: 'M14.5 5.5 8 12l6.5 6.5', right: 'M9.5 5.5 16 12l-6.5 6.5',
  edit: 'M4 20h4L19.5 8.5l-4-4L4 16z', trash: 'M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13', down: 'm6 9.5 6 6 6-6', check: 'M5 12.5 10 17.5 19.5 7',
} as const
export type IconName = keyof typeof PATHS
export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
)
