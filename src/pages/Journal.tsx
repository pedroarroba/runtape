import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { addDays, fmtDate, fmtMonth, fmtShort, fmtWeekdayLong, monthStart, nowClock, uid } from '../lib/dates'
import { useStore } from '../lib/store'
import type { Day, Journal as Entry } from '../lib/types'
import { Icon } from '../ui/Brand'
import { RowActions } from '../ui/bits'

const PROMPTS: [keyof Pick<Entry, 'how' | 'accomplished' | 'better' | 'learned' | 'grateful' | 'notes'>, string][] = [
  ['how', 'Como foi o meu dia?'], ['accomplished', 'O que eu realizei?'], ['better', 'O que eu poderia ter feito melhor?'],
  ['learned', 'O que eu aprendi?'], ['grateful', 'Pelo que sinto gratidão?'], ['notes', 'Anotações pessoais'],
]
const MOODS = ['Pesado', 'Baixo', 'Estável', 'Bom', 'Radiante']
/** Mood as a waveform: from almost flat to full. */
const Wave = ({ m }: { m: number }) => <svg viewBox="0 0 40 24" width="40" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d={`M2 12q4.5 ${-m * 3.8} 9 0t9 0 9 0 9 0`} /></svg>

export default function Journal() {
  const { today } = useStore()
  const [day, setDay] = useState(today)
  return <Page key={day} day={day} setDay={setDay} />
}

type Draft = Omit<Entry, 'id' | 'day' | 'at'>
const blank: Draft = { mood: null, how: '', accomplished: '', better: '', learned: '', grateful: '', notes: '' }
const pickDraft = (e?: Entry): Draft => e ? { mood: e.mood, how: e.how, accomplished: e.accomplished, better: e.better, learned: e.learned, grateful: e.grateful, notes: e.notes } : blank

function Page({ day, setDay }: { day: Day; setDay: (d: Day) => void }) {
  const { data, today, put, drop } = useStore()
  const row = data.journal_entries.find(j => j.day === day)
  const [d, setD] = useState<Draft>(() => pickDraft(row))
  const [state, setState] = useState<'idle' | 'typing' | 'saving' | 'saved' | 'failed'>(row ? 'saved' : 'idle')
  const id = useRef(row?.id ?? uid()), at = useRef(row?.at ?? nowClock())
  const draft = useRef(d), dirty = useRef(false), timer = useRef(0), queue = useRef(Promise.resolve())
  const putRef = useRef(put); putRef.current = put
  const flush = () => {
    clearTimeout(timer.current)
    if (!dirty.current) return
    dirty.current = false
    const v = draft.current
    // Saves run one after another, so an older version never lands on top of a newer one.
    queue.current = queue.current.then(async () => { setState('saving'); const ok = await putRef.current('journal_entries', { id: id.current, day, at: at.current, ...v }); if (!ok) dirty.current = true; setState(ok ? (dirty.current ? 'typing' : 'saved') : 'failed') })
  }
  const change = (v: Partial<Draft>) => { draft.current = { ...draft.current, ...v }; setD(draft.current); dirty.current = true; setState('typing'); clearTimeout(timer.current); timer.current = window.setTimeout(flush, 900) }
  const flushRef = useRef(flush); flushRef.current = flush
  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') flushRef.current() }
    document.addEventListener('visibilitychange', hide)
    return () => { document.removeEventListener('visibilitychange', hide); flushRef.current() }
  }, [])
  // Deleting, or undoing a delete, changes the entry from outside the page.
  const known = useRef(!!row)
  useEffect(() => {
    if (known.current && !row && state === 'saved') { draft.current = blank; setD(blank); id.current = uid(); setState('idle') }
    if (!known.current && row && !dirty.current && state === 'idle') { draft.current = pickDraft(row); setD(draft.current); id.current = row.id; at.current = row.at; setState('saved') }
    known.current = !!row
  }, [row, state])
  const archive = [...data.journal_entries].sort((a, b) => a.day < b.day ? 1 : -1)
  const months = [...new Set(archive.map(j => monthStart(j.day)))]
  return (
    <div className="page journal">
      <motion.section className="sheet-paper" initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35 }}>
        <header>
          <div><h1>{fmtWeekdayLong(day)}</h1><p className="mono">{fmtDate(day)}</p></div>
          <span className="pager">
            <button className="icon-btn" onClick={() => setDay(addDays(day, -1))} aria-label="Dia anterior"><Icon name="left" /></button>
            <input type="date" className="mono" aria-label="Ir para a data" max={today} value={day} onChange={e => e.target.value && e.target.value <= today && setDay(e.target.value)} />
            <button className="icon-btn" onClick={() => setDay(addDays(day, 1))} disabled={day >= today} aria-label="Próximo dia"><Icon name="right" /></button>
          </span>
        </header>
        <div className="moods" role="group" aria-label="Humor (opcional)">{MOODS.map((m, i) => <button key={m} aria-pressed={d.mood === i + 1} onClick={() => change({ mood: d.mood === i + 1 ? null : i + 1 })}><Wave m={i + 0.4} />{m}</button>)}</div>
        {PROMPTS.map(([k, label]) => <label key={k} className="ruled"><span>{label}</span><div data-v={d[k] + '\n'}><textarea rows={1} maxLength={20000} value={d[k]} onChange={e => change({ [k]: e.target.value })} onBlur={flush} /></div></label>)}
        <footer aria-live="polite">
          <span>{{ idle: 'Salva enquanto você escreve', typing: 'Escrevendo', saving: 'Salvando', saved: 'Salvo', failed: 'Não foi salvo. Seu texto continua aqui.' }[state]}</span>
          {state === 'failed' && <button className="btn small" onClick={flush}>Salvar de novo</button>}
          {row && <RowActions label="esta entrada" onDelete={() => { clearTimeout(timer.current); dirty.current = false; drop('journal_entries', row.id, 'Entrada do diário excluída') }} />}
        </footer>
      </motion.section>
      <aside>
        <h2 className="section">Arquivo</h2>
        {archive.length ? months.map(m => <div key={m}><h3>{fmtMonth(m)}</h3><ul>{archive.filter(j => monthStart(j.day) === m).map(j => (
          <li key={j.id}><button aria-current={j.day === day || undefined} onClick={() => setDay(j.day)}><time className="mono">{fmtShort(j.day)}</time><span>{PROMPTS.map(([k]) => j[k]).find(Boolean) || 'Sem texto'}</span>{j.mood && <Wave m={j.mood - 0.6} />}{j.mood && <span className="sr">Humor: {MOODS[j.mood - 1]}</span>}</button></li>))}</ul></div>) : <p className="quiet">As entradas ficam aqui, das mais recentes às mais antigas.</p>}
      </aside>
    </div>
  )
}
