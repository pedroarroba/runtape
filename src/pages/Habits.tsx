import { motion } from 'motion/react'
import { useState } from 'react'
import { addDays, fmtMedium, fmtWeekday, nowClock, plural, range, uid, weekStart } from '../lib/dates'
import { habitRate, habitStats } from '../lib/metrics'
import { useStore } from '../lib/store'
import type { Day, Habit } from '../lib/types'
import { Icon } from '../ui/Brand'
import { Counter, Empty, RowActions } from '../ui/bits'
import { monthLabel, useEndScroll } from '../ui/charts'
import { useForms } from '../ui/forms'

const WEEKS = 53
/** A year of one habit as punched paper tape: a hole for each day it was kept. */
function PunchTape({ habit, days, today, onToggle }: { habit: Habit; days: Set<Day>; today: Day; onToggle: (d: Day) => void }) {
  const [hot, setHot] = useState('')
  const start = addDays(weekStart(today), -(WEEKS - 1) * 7), G = 15, top = 24, box = useEndScroll()
  const cols = Array.from({ length: WEEKS }, (_, i) => addDays(start, i * 7))
  const all = range(start, addDays(weekStart(today), 6))
  const locked = (d: Day) => d > today || d < habit.started_on || (!!habit.archived_on && d >= habit.archived_on)
  return (
    <figure className="punch">
      <div className="heat-scroll" ref={box}>
        <svg viewBox={`0 0 ${WEEKS * G + 14} ${top + 7 * G + 8}`} role="img" aria-label={`${habit.name}: cumprido em ${plural([...days].filter(d => d >= start).length, 'dia')} nas últimas ${WEEKS} semanas`} onPointerLeave={() => setHot('')}>
          <rect width="100%" height="100%" rx="2" className="punch-paper" />
          {cols.map((c, i) => <text key={c} x={9 + i * G} y="16">{monthLabel(cols, i)}</text>)}
          {all.map((d, i) => {
            const x = 7 + Math.floor(i / 7) * G + G / 2, y = top + (i % 7) * G + G / 2, on = days.has(d), off = locked(d)
            return (
              <g key={d} data-off={off || undefined} onPointerEnter={() => setHot(off ? '' : `${fmtMedium(d)}, ${on ? 'cumprido' : 'não cumprido'}`)} onClick={off ? undefined : () => onToggle(d)}>
                <rect x={x - G / 2} y={y - G / 2} width={G} height={G} fill="transparent" />
                {on ? <motion.circle cx={x} cy={y} className="hole" initial={{ r: 0 }} animate={{ r: 5.1 }} transition={{ duration: 0.25 }} /> : <circle cx={x} cy={y} r={off ? 0.7 : 1.5} className="dot" />}
              </g>)
          })}
        </svg>
      </div>
      <figcaption className="mono">{hot || 'Selecione um ponto para marcar ou desmarcar um dia'}</figcaption>
    </figure>
  )
}

export default function Habits() {
  const { data, today, put, drop, dropForever, say } = useStore()
  const open = useForms()
  const active = data.habits.filter(h => !h.archived_on), archived = data.habits.filter(h => h.archived_on)
  const week = range(addDays(today, -6), today)
  const rate = habitRate(data, addDays(today, -29), today)
  const toggle = (h: Habit, d: Day) => { const c = data.habit_completions.find(x => x.habit_id === h.id && x.day === d); return c ? drop('habit_completions', c.id, 'Registro do hábito excluído') : put('habit_completions', { id: uid(), habit_id: h.id, day: d, at: d === today ? nowClock() : '12:00' }) }
  const remove = (h: Habit) => open({ form: 'confirm', title: 'Excluir este hábito?', action: 'Excluir hábito', body: `O hábito “${h.name}” e todo o seu histórico (${plural(data.habit_completions.filter(c => c.habit_id === h.id).length, 'registro')}) serão excluídos para sempre. Para parar de acompanhar e manter o histórico, arquive o hábito.`, run: () => dropForever('habits', [h.id]) })
  return (
    <div className="page habits">
      <header className="page-head"><div><h1>Hábitos</h1>{rate !== null && <p className="lead">Você cumpriu <b className="mono"><Counter value={rate * 100} />%</b> do que planejou nos últimos 30 dias.</p>}</div><button className="btn" onClick={() => open({ form: 'habit' })}>Novo hábito</button></header>
      {active.length ? <div className="habit-list">{active.map(h => {
        const s = habitStats(data, h, today)
        return (
          <article key={h.id}>
            <header>
              <div><h2>{h.name}</h2><p className="quiet">{h.frequency === 'daily' ? 'Todos os dias' : `${plural(h.times_per_week, 'vez', 'vezes')} por semana`}, desde {fmtMedium(h.started_on)}</p></div>
              <RowActions label={h.name} onEdit={() => open({ form: 'habit', row: h })} onDelete={() => remove(h)} />
            </header>
            <div className="habit-week" role="group" aria-label={`${h.name}, últimos sete dias`}>
              {week.map(d => { const on = s.days.has(d); return <button key={d} aria-pressed={on} disabled={d < h.started_on} aria-label={`${fmtMedium(d)}`} data-today={d === today || undefined} onClick={() => toggle(h, d)}><span>{fmtWeekday(d)}</span><i>{on && <motion.b initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}><Icon name="check" size={16} /></motion.b>}</i></button> })}
            </div>
            <dl><div><dd className="mono"><Counter value={s.current} /></dd><dt>{s.unit === 'day' ? (s.current === 1 ? 'dia seguido' : 'dias seguidos') : (s.current === 1 ? 'semana seguida' : 'semanas seguidas')}</dt></div><div><dd className="mono">{s.best}</dd><dt>recorde</dt></div><div><dd className="mono"><Counter value={s.rate * 100} />%</dd><dt>{h.frequency === 'daily' ? '30 dias' : '5 semanas'}</dt></div><div><dd className="mono">{s.total}</dd><dt>no total</dt></div></dl>
            <PunchTape habit={h} days={s.days} today={today} onToggle={d => toggle(h, d)} />
            <p className="habit-foot"><button className="text-btn" onClick={() => open({ form: 'done', habit: h.id })}>Marcar outro dia</button><button className="text-btn" onClick={async () => { if (await put('habits', { ...h, archived_on: addDays(today, 1) })) say(`Hábito arquivado: ${h.name}`) }}>Arquivar</button></p>
          </article>)
      })}</div> : <Empty title="Comece com um" action="Novo hábito" onAction={() => open({ form: 'habit' })}>Cada hábito tem a sua própria fita de papel. Cada dia cumprido faz um furo nela.</Empty>}
      {archived.length > 0 && <section><h2 className="section">Arquivados</h2><ul className="lines">{archived.map(h => <li key={h.id}><div><b>{h.name}</b><small>{plural(data.habit_completions.filter(c => c.habit_id === h.id).length, 'registro')}</small></div><span className="row-actions"><button className="text-btn" onClick={() => put('habits', { ...h, archived_on: null })}>Restaurar</button><RowActions label={h.name} onDelete={() => remove(h)} /></span></li>)}</ul></section>}
    </div>
  )
}
