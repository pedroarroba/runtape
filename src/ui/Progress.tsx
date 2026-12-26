import { useEffect, useState, type CSSProperties } from 'react'
import type { DayProgress } from '../lib/metrics'
import { Icon } from './Brand'

/**
 * The day as one lane. The solid part is the share of goals finished; the paler part ahead of it is what the open
 * goals already add up to. A mark on the lane stands for each goal, and the runner waits at the last one finished.
 */
export function ProgressLane({ progress: { met, total, ratio, underway } }: { progress: DayProgress }) {
  const [shown, setShown] = useState({ r: 0, u: 0 })
  useEffect(() => { const id = setTimeout(() => setShown({ r: ratio ?? 0, u: underway }), 60); return () => clearTimeout(id) }, [ratio, underway])
  const pct = Math.round((ratio ?? 0) * 100)
  return (
    <div className="lane" role="progressbar" aria-label="Metas concluídas hoje" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={`${pct}%, ${met} de ${total} metas concluídas`}
      data-done={ratio === 1 || undefined} style={{ '--r': shown.r, '--u': shown.u } as CSSProperties}>
      <i className="lane-under" /><i className="lane-fill" />
      {Array.from({ length: Math.max(0, total) }, (_, i) => <i key={i} className="lane-tick" data-on={i < met || undefined} style={{ '--at': (i + 1) / total } as CSSProperties} />)}
      <b className="runner" key={met}>{ratio === 1 && <Icon name="check" size={16} />}</b>
    </div>
  )
}
