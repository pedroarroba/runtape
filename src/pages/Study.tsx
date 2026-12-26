import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { addDays, diffDays, fmtMedium, fmtMin, fmtShort, monthStart, relDay, weekStart } from '../lib/dates'
import { byDay, goalOn, streak, sum, tally } from '../lib/metrics'
import { useStore } from '../lib/store'
import type { NoteKind } from '../lib/types'
import { Empty, RowActions, Stat, Tabs } from '../ui/bits'
import { Bars, MonthGrid, RAMP, Ranks, shade } from '../ui/charts'
import { NOTE_KINDS, useForms } from '../ui/forms'

export default function Study() {
  const { data, today, drop, put } = useStore()
  const open = useForms()
  const [tab, setTab] = useState<'sessions' | 'cards'>('sessions')
  const [kind, setKind] = useState<NoteKind | ''>('')
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(10)
  const s = [...data.study_sessions].sort((a, b) => a.day + a.at < b.day + b.at ? 1 : -1)
  const per = byDay(s, x => x.minutes), total = sum(s, x => x.minutes)
  const first = s.length ? s[s.length - 1].day : today
  const from30 = addDays(today, -29) > first ? addDays(today, -29) : first
  const run = streak(new Set(per.keys()), today)
  const goal = goalOn(data, today).study_minutes
  const wk = Array.from({ length: 12 }, (_, i) => addDays(weekStart(today), (i - 11) * 7))
  const cards = data.knowledge_notes.filter(n => (!kind || n.kind === kind) && (!q || `${n.title} ${n.body} ${n.subject}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => a.day < b.day ? 1 : -1)
  const groups = [...new Set(s.slice(0, shown).map(x => x.day))]
  return (
    <div className="page study">
      <header className="page-head"><h1>Conhecimento</h1>{tab === 'sessions' ? <button className="btn" onClick={() => open({ form: 'study' })}>Registrar sessão</button> : <button className="btn" onClick={() => open({ form: 'note' })}>Nova ficha</button>}</header>
      <Tabs id="study" tabs={[['sessions', 'Sessões de estudo'], ['cards', `Diário de conhecimento (${data.knowledge_notes.length})`]]} value={tab} onChange={setTab} />
      {tab === 'sessions' ? <>
        <dl className="stats six">
          <Stat label="Total de estudo" value={total} format={fmtMin} />
          <Stat label="Nesta semana" value={sum(s.filter(x => x.day >= weekStart(today)), x => x.minutes)} format={fmtMin} />
          <Stat label="Neste mês" value={sum(s.filter(x => x.day >= monthStart(today)), x => x.minutes)} format={fmtMin} />
          <Stat label="Sessão média" value={s.length ? total / s.length : 0} format={fmtMin} />
          <Stat label="Dias com estudo" note="últimos 30 dias" value={s.length ? [...per.keys()].filter(d => d >= from30).length / (diffDays(today, from30) + 1) * 100 : 0} format={n => `${Math.round(n)}%`} />
          <Stat label="Dias seguidos" note={`recorde: ${run.best}`} value={run.current} />
        </dl>
        <section className="split even">
          <MonthGrid title="Calendário de estudos" today={today} cell={d => { const m = per.get(d); if (!m) return null; const r = m / Math.max(goal * 1.5, 60); return { style: { background: shade(RAMP.violet, r), color: r > 0.8 ? '#fff' : undefined }, label: fmtMin(m) } }} />
          <Ranks title="Assuntos mais estudados" rows={tally(s, x => [x.subject], x => x.minutes)} format={fmtMin} />
        </section>
        <Bars title="Tempo de estudo por semana" format={fmtMin} every={2} bars={wk.map(w => ({ key: w, label: fmtShort(w), title: `Semana de ${fmtMedium(w)}`, value: sum(s.filter(x => x.day >= w && x.day < addDays(w, 7)), x => x.minutes) }))} />
        <section>
          <h2 className="section">Linha do tempo</h2>
          {s.length ? groups.map(d => (
            <div key={d} className="day-group"><h3>{relDay(d, today)}</h3><ul className="lines">{s.slice(0, shown).filter(x => x.day === d).map(x => (
              <li key={x.id}><time className="mono">{x.at}<small>{fmtMin(x.minutes)}</small></time><div><b>{x.topic || x.subject}</b><small>{[x.topic && x.subject, x.method, x.productivity && `Foco ${x.productivity} de 5`].filter(Boolean).join(', ')}</small>{x.notes && <p>{x.notes}</p>}</div><RowActions label="sessão" onEdit={() => open({ form: 'study', row: x })} onDelete={() => drop('study_sessions', x.id, 'Sessão excluída')} /></li>))}</ul></div>
          )) : <Empty title="Nenhuma sessão de estudo ainda" action="Registrar sessão" onAction={() => open({ form: 'study' })}>Assunto, tópico e tempo. As horas se somam sozinhas.</Empty>}
          {s.length > shown && <button className="text-btn" onClick={() => setShown(n => n + 20)}>Ver sessões anteriores</button>}
        </section>
      </> : <>
        <div className="card-filter">
          <div className="chips"><button className="chip" aria-pressed={!kind} onClick={() => setKind('')}>Todas</button>{(Object.keys(NOTE_KINDS) as NoteKind[]).map(k => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{NOTE_KINDS[k]}</button>)}</div>
          <input type="search" aria-label="Buscar fichas" placeholder="Buscar fichas" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        {cards.length ? <div className="index-cards"><AnimatePresence>{cards.map(n => (
          <motion.article key={n.id} layout data-kind={n.kind} data-done={n.resolved || undefined} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.25 }}>
            <header><span>{NOTE_KINDS[n.kind]}</span><time className="mono">{fmtShort(n.day)}</time></header>
            <h3>{n.title}</h3>{n.body && <p>{n.body}</p>}
            <footer><span>{n.subject}</span>{(n.kind === 'question' || n.kind === 'research') && <button className="text-btn" onClick={() => put('knowledge_notes', { ...n, resolved: !n.resolved })}>{n.resolved ? 'Reabrir' : n.kind === 'question' ? 'Marcar como respondida' : 'Marcar como pesquisado'}</button>}<RowActions label={n.title} onEdit={() => open({ form: 'note', row: n })} onDelete={() => drop('knowledge_notes', n.id, 'Ficha excluída')} /></footer>
          </motion.article>))}</AnimatePresence></div>
          : data.knowledge_notes.length ? <Empty title="Nenhuma ficha encontrada">Tente outra categoria ou uma busca mais curta.</Empty>
          : <Empty title="Nenhuma ficha ainda" action="Nova ficha" onAction={() => open({ form: 'note' })}>Guarde o que você quer lembrar: um conceito, uma ideia, uma lição, uma pergunta ou algo para pesquisar depois.</Empty>}
      </>}
    </div>
  )
}
