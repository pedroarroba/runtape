import { useState } from 'react'
import { addDays, dec, diffDays, num, fmtMedium, fmtMin, fmtShort, monthStart, monthEnd, plural, range, relDay, weekday, weekStart } from '../lib/dates'
import { PERF } from '../lib/entries'
import { goalOn, sum, tally } from '../lib/metrics'
import { useStore } from '../lib/store'
import type { Performance } from '../lib/types'
import { Empty, RowActions, Stat } from '../ui/bits'
import { Bars, MonthGrid, Ranks } from '../ui/charts'
import { Meter, useForms } from '../ui/forms'

export const PERF_KEYS: Performance[] = ['exceptional', 'on_track', 'below']
export function Distribution({ counts }: { counts: Record<Performance, number> }) {
  const total = PERF_KEYS.reduce((s, k) => s + counts[k], 0)
  return (
    <figure className="chart dist">
      <figcaption><span>Como foram os treinos</span></figcaption>
      {total ? <div className="dist-bar" aria-hidden="true">{PERF_KEYS.filter(k => counts[k]).map(k => <i key={k} data-p={k} style={{ flexGrow: counts[k] }} />)}</div> : null}
      <ul>{PERF_KEYS.map(k => <li key={k}><Meter p={k} /><span>{PERF[k]}</span><b className="mono">{counts[k]}</b><span className="mono">{total ? Math.round(counts[k] / total * 100) : 0}%</span></li>)}</ul>
    </figure>
  )
}

export default function Training() {
  const { data, today, drop } = useStore()
  const open = useForms()
  const [shown, setShown] = useState(8)
  const [type, setType] = useState('')
  const t = [...data.training_sessions].sort((a, b) => a.day + a.at < b.day + b.at ? 1 : -1)
  const first = t.length ? t[t.length - 1].day : today
  const weeks = Math.max(1, Math.ceil((diffDays(today, weekStart(first)) + 1) / 7))
  const planned = range(monthStart(today), today).filter(d => d >= first && goalOn(data, d).training_days.includes(weekday(d)))
  const trainedDays = new Set(t.map(x => x.day))
  const kept = [...trainedDays].filter(d => d >= monthStart(today) && d <= monthEnd(today)).length
  const counts = Object.fromEntries(PERF_KEYS.map(k => [k, t.filter(x => x.performance === k).length])) as Record<Performance, number>
  const wk = Array.from({ length: 12 }, (_, i) => addDays(weekStart(today), (i - 11) * 7))
  const list = type ? t.filter(x => x.type === type) : t
  const strip = t.slice(0, 40).reverse()
  return (
    <div className="page training">
      <section className="console">
        <header><h1>Desempenho</h1><button className="btn light" onClick={() => open({ form: 'training' })}>Registrar treino</button></header>
        <div className="signal" role="img" aria-label={strip.length === 1 ? 'Seu último treino' : `Seus últimos ${strip.length} treinos, do mais antigo ao mais recente`}>
          {strip.map(x => <button key={x.id} tabIndex={-1} title={`${fmtMedium(x.day)}, ${x.type}: ${PERF[x.performance]}`} onClick={() => open({ form: 'training', row: x })}><Meter p={x.performance} /></button>)}
          {!strip.length && <p>Cada treino avaliado acrescenta um nível aqui.</p>}
        </div>
        <p className="signal-key">{PERF_KEYS.map(k => <span key={k}><Meter p={k} />{PERF[k]}</span>)}</p>
        <dl className="stats">
          <Stat label="Treinos" value={t.length} />
          <Stat label="Por semana" note={weeks === 1 ? 'na primeira semana' : `em ${weeks} semanas`} value={t.length / weeks} format={n => dec(n, 1)} />
          <Stat label="Neste mês" note={planned.length === 1 ? '1 dia planejado até hoje' : `${planned.length} dias planejados até hoje`} value={kept} format={n => plural(Math.round(n), 'dia')} />
          <Stat label="Tempo de treino" value={sum(t, x => x.minutes)} format={fmtMin} />
        </dl>
      </section>
      <section className="trio">
        <MonthGrid title="Calendário de treinos" today={today} cell={d => { const x = t.filter(s => s.day === d); return x.length ? { mark: <Meter p={x[0].performance} />, style: { background: 'var(--lavender)' }, label: x.map(s => `${s.type}, ${PERF[s.performance].toLowerCase()}`).join('; ') } : null }} />
        <Distribution counts={counts} />
        <Ranks title="Grupos musculares mais treinados" color="var(--violet-2)" rows={tally(t, x => x.muscle_groups, () => 1)} format={n => plural(n, 'treino')} />
      </section>
      <Bars title="Tempo de treino por semana" color="var(--violet)" format={fmtMin} every={2} bars={wk.map(w => ({ key: w, label: fmtShort(w), title: `Semana de ${fmtMedium(w)}`, value: sum(t.filter(x => x.day >= w && x.day < addDays(w, 7)), x => x.minutes) }))} />
      <section>
        <h2 className="section">Histórico de treinos {t.length > 0 && <label className="inline-select"><span className="sr">Filtrar por tipo</span><select value={type} onChange={e => setType(e.target.value)}><option value="">Todos os tipos</option>{[...new Set(t.map(x => x.type))].sort().map(x => <option key={x}>{x}</option>)}</select></label>}</h2>
        {list.length ? <div className="ledger">{list.slice(0, shown).map(x => {
          const ex = data.training_exercises.filter(e => e.session_id === x.id).sort((a, b) => a.position - b.position)
          return (
            <details key={x.id}>
              <summary><Meter p={x.performance} /><span>{x.type}<small>{relDay(x.day, today)}</small></span><span className="mono">{fmtMin(x.minutes)}</span></summary>
              <div className="log">
                <p className="verdict"><b>{PERF[x.performance]}.</b> {x.performance_note}</p>
                {ex.length > 0 && <table><thead><tr><th>Exercício</th><th>Séries</th><th>Reps</th><th>kg</th></tr></thead><tbody>{ex.map(e => <tr key={e.id}><th scope="row">{e.name}</th><td className="mono">{e.sets ?? '–'}</td><td className="mono">{e.reps ?? '–'}</td><td className="mono">{e.weight_kg === null ? '–' : num(e.weight_kg, 2)}</td></tr>)}</tbody></table>}
                {x.notes && <p>{x.notes}</p>}
                <p className="quiet">{[x.muscle_groups.join(', '), x.intensity && `Intensidade ${x.intensity} de 5`, `${fmtMedium(x.day)} às ${x.at}`].filter(Boolean).join('. ')}</p>
                <RowActions label={`treino: ${x.type}`} onEdit={() => open({ form: 'training', row: x })} onDelete={() => drop('training_sessions', x.id, 'Treino excluído')} />
              </div>
            </details>)
        })}</div> : <Empty title="Nenhum treino ainda" action="Registrar treino" onAction={() => open({ form: 'training' })}>Depois de cada treino, você avalia como foi. Com o passar das semanas, os níveis revelam um padrão.</Empty>}
        {list.length > shown && <button className="text-btn" onClick={() => setShown(n => n + 20)}>Ver treinos anteriores</button>}
      </section>
    </div>
  )
}
