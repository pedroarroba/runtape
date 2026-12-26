import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { addDays, dec, num, fmtLitres, fmtMedium, fmtShort, fmtWeekday, nowClock, range, relDay, uid } from '../lib/dates'
import { byDay, firstDay, goalOn } from '../lib/metrics'
import { useStore } from '../lib/store'
import type { Goal } from '../lib/types'
import { Counter, Empty, Field, Form, Num, RowActions, Sheet, Stat, Tabs } from '../ui/bits'
import { Bars } from '../ui/charts'
import { useForms } from '../ui/forms'
import { Tank } from '../ui/Tank'

/** Changes one goal from today on. Past days keep the goal they were lived under. */
export function useGoalSaver() {
  const { data, today, put } = useStore()
  return (v: Partial<Goal>) => {
    const { id, effective_from, ...g } = goalOn(data, today)
    const existing = data.daily_goals.find(x => x.effective_from === today)
    return put('daily_goals', { ...g, ...v, id: existing?.id ?? uid(), effective_from: today })
  }
}

export default function Water() {
  const { data, today, put, drop } = useStore()
  const open = useForms(), save = useGoalSaver()
  const [span, setSpan] = useState<'week' | 'month'>('week')
  const [editing, setEditing] = useState(false)
  const [goalMl, setGoalMl] = useState<number | null>(null)
  const [shown, setShown] = useState(7)
  const daily = useMemo(() => byDay(data.water_records, x => x.ml), [data.water_records])
  const goal = goalOn(data, today).water_ml, total = daily.get(today) ?? 0, ratio = goal ? total / goal : 0
  const days = range(addDays(today, span === 'week' ? -6 : -29), today)
  const f = firstDay(data)
  const lived = f ? days.filter(d => d >= f) : [], met = lived.filter(d => { const g = goalOn(data, d).water_ml; return g > 0 && (daily.get(d) ?? 0) >= g }).length
  const sum = lived.reduce((s, d) => s + (daily.get(d) ?? 0), 0)
  const history = [...daily.keys()].sort().reverse()
  const add = (ml: number) => put('water_records', { id: uid(), day: today, at: nowClock(), ml })
  const marks = goal ? [0.25, 0.5, 0.75, 1] : []
  return (
    <div className="page water">
      <section className="vessel" aria-label="Água hoje">
        <Tank level={ratio} />
        <div className="ruler" aria-hidden="true">{marks.map(m => <span key={m} className="mono" style={{ bottom: `${m * 86}%` }}>{num(goal * m / 1000, 2)} L</span>)}</div>
        <div className="vessel-read">
          <h1>Água</h1>
          <p className="vessel-total"><Counter value={total / 1000} format={n => dec(n, 2)} /><small>{total === 1000 ? 'litro' : 'litros'}</small></p>
          <p className="vessel-sub">{goal ? <><b className="mono"><Counter value={ratio * 100} />%</b> de {fmtLitres(goal)}</> : 'Sem meta definida'} <button className="text-btn" onClick={() => { setGoalMl(goal); setEditing(true) }}>Alterar meta</button></p>
          <AnimatePresence>{goal > 0 && ratio >= 1 && <motion.p className="seal" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.5, duration: 0.6 }}>Meta atingida. O dia está completo.</motion.p>}</AnimatePresence>
        </div>
        <div className="vessel-actions">
          {[150, 250, 500].map(ml => <button key={ml} className="btn" onClick={() => add(ml)}>+{ml} ml</button>)}
          <button className="btn quiet" onClick={() => open({ form: 'water' })}>Outra quantidade</button>
        </div>
      </section>

      <section className="split">
        <div>
          <Tabs id="water" tabs={[['week', '7 dias'], ['month', '30 dias']]} value={span} onChange={setSpan} />
          <Bars key={span} title="Água por dia" format={fmtLitres} goal={goal} height={220}
            bars={days.map(d => ({ key: d, label: span === 'week' ? fmtWeekday(d) : fmtShort(d), title: fmtMedium(d), value: daily.get(d) ?? 0 }))} every={span === 'week' ? 1 : 7} />
        </div>
        <dl className="stats col">
          <Stat label="Média diária" value={lived.length ? sum / lived.length / 1000 : 0} format={n => `${dec(n, 2)} L`} />
          <Stat label="Dias na meta" value={met} format={n => `${Math.round(n)} de ${lived.length}`} />
          <Stat label="Total desde o início" value={[...daily.values()].reduce((a, b) => a + b, 0) / 1000} format={n => `${dec(n, 1)} L`} />
        </dl>
      </section>

      <section>
        <h2 className="section">Histórico</h2>
        {history.length ? <div className="ledger">
          {history.slice(0, shown).map(d => (
            <details key={d} open={d === today}>
              <summary><span>{relDay(d, today)}</span><span className="mono">{fmtLitres(daily.get(d)!)}</span></summary>
              <ul>{data.water_records.filter(r => r.day === d).sort((a, b) => a.at < b.at ? -1 : 1).map(r => (
                <li key={r.id}><time className="mono">{r.at}</time><span className="mono">{r.ml} ml</span><RowActions label={`${r.ml} ml às ${r.at}`} onEdit={() => open({ form: 'water', row: r })} onDelete={() => drop('water_records', r.id, `Registro de ${r.ml} ml excluído`)} /></li>
              ))}</ul>
            </details>
          ))}
          {history.length > shown && <button className="text-btn" onClick={() => setShown(s => s + 21)}>Ver dias anteriores</button>}
        </div> : <Empty title="Nenhum registro de água ainda" action="Adicionar 250 ml" onAction={() => add(250)}>Toque em uma quantidade acima. Cada registro guarda o seu horário.</Empty>}
      </section>
      <AnimatePresence>{editing && <Sheet title="Meta diária de água" onClose={() => setEditing(false)}>
        <Form onSave={async () => { if (goalMl === null) return 'Informe uma meta.'; if (await save({ water_ml: goalMl })) setEditing(false) }}>
          <Field label="Meta em ml" hint="2500 ml são 2,5 litros. Digite 0 para registrar sem meta. Vale a partir de hoje."><Num value={goalMl} onChange={setGoalMl} min={0} max={20000} step={50} required autoFocus /></Field>
        </Form></Sheet>}</AnimatePresence>
    </div>
  )
}
