import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState, type ReactNode } from 'react'
import { addDays, addMonths, fmtLitres, fmtLong, fmtMedium, fmtMin, fmtMonth, fmtMonthShort, fmtShort, monthEnd, monthStart, num, plural, range, weekStart } from '../lib/dates'
import { entriesOn } from '../lib/entries'
import { completedAt, dayParts, dayScore, firstDay, milestones, period, personalBests, review, type Area, type Period } from '../lib/metrics'
import { useStore } from '../lib/store'
import { Icon } from '../ui/Brand'
import { Counter, EASE, Empty, Stat, Tabs } from '../ui/bits'
import { Bars, Heat, Ranks, type Bar } from '../ui/charts'
import { Distribution } from './Training'

type View = 'evolution' | 'day' | 'week' | 'month' | 'records'
const pct = (n: number | null) => n === null ? '–' : `${Math.round(n * 100)}%`

export default function Analytics({ go }: { go: (r: string) => void }) {
  const { data, today } = useStore()
  const [view, setView] = useState<View>('evolution')
  const first = firstDay(data)
  return (
    <div className="page analytics">
      <header className="page-head"><div><h1>Sua evolução</h1>{first && <p className="lead">Registros desde {fmtMedium(first)}.</p>}</div></header>
      {!first ? <Empty title="Nada para medir ainda" action="Ir para hoje" onAction={() => go('today')}>Esta página é calculada somente com o que você registra. Em alguns dias, aparecem as primeiras comparações.</Empty> : <>
        <Tabs id="analytics" tabs={[['evolution', 'Ao longo do tempo'], ['day', 'Dia'], ['week', 'Revisão semanal'], ['month', 'Retrospectiva mensal'], ['records', 'Recordes pessoais']]} value={view} onChange={setView} />
        <AnimatePresence mode="wait" initial={false}><motion.div key={view} className="view" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: EASE }}>
          {view === 'evolution' ? <Evolution /> : view === 'day' ? <DayView /> : view === 'records' ? <Records /> : <ReviewView key={view} kind={view} />}
        </motion.div></AnimatePresence></>}
      <span className="sr">{fmtLong(today)}</span>
    </div>
  )
}

function Evolution() {
  const { data, today } = useStore()
  const [unit, setUnit] = useState<'week' | 'month'>('week')
  const series = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const from = unit === 'week' ? addDays(weekStart(today), (i - 11) * 7) : addMonths(monthStart(today), i - 11)
    return period(data, from, unit === 'week' ? addDays(from, 6) : monthEnd(from), today)
  }), [data, today, unit])
  const bars = (f: (p: Period) => number): Bar[] => series.map(p => ({ key: p.from, label: unit === 'week' ? fmtShort(p.from) : fmtMonthShort(p.from), title: unit === 'week' ? `Semana de ${fmtMedium(p.from)}` : fmtMonth(p.from), value: f(p) }))
  const every = unit === 'week' ? 3 : 2, per = unit === 'week' ? 'por semana' : 'por mês'
  const all = useMemo(() => period(data, firstDay(data)!, today, today), [data, today])
  const last30 = useMemo(() => period(data, addDays(today, -29), today, today), [data, today])
  const scoreOf = useMemo(() => { const m = new Map<string, number | null>(), f = firstDay(data)!; return (d: string) => { if (!m.has(d)) m.set(d, d < f ? null : dayScore(data, d)); return m.get(d)! } }, [data])
  const p100 = (n: number) => `${Math.round(n)}%`
  const chapter = (title: string, lead: ReactNode, stats: ReactNode, charts: ReactNode) => <section className="chapter"><div><h2>{title}</h2><p>{lead}</p><dl>{stats}</dl></div><div className="chapter-charts">{charts}</div></section>
  return <>
    <Heat title="Pontuação diária, últimas 26 semanas" today={today} value={scoreOf} label={d => pct(scoreOf(d))} note="Média das metas em cada dia. Em amarelo, os dias completos" />
    <div className="toggle-row"><Tabs id="unit" tabs={[['week', 'Por semana'], ['month', 'Por mês']]} value={unit} onChange={setUnit} /></div>
    {chapter('Corpo', <>Nos últimos 30 dias, você treinou {plural(last30.workouts, 'vez', 'vezes')} e bateu a meta de água em {last30.waterDays} de {plural(last30.days, 'dia')}.</>,
      <><Stat label="Treinos" value={all.workouts} /><Stat label="Tempo de treino" value={all.trainingMin} format={fmtMin} /><Stat label="Água" value={all.water / 1000} format={n => `${num(n)} L`} /></>,
      <><Bars title={`Treinos ${per}`} color="var(--violet)" whole format={n => num(n)} every={every} height={130} bars={bars(p => p.workouts)} /><Bars title={`Tempo de treino ${per}`} color="var(--violet)" format={fmtMin} every={every} height={130} bars={bars(p => p.trainingMin)} /><Bars title="Dias na meta de água" format={p100} every={every} height={130} bars={bars(p => p.days ? p.waterDays / p.days * 100 : 0)} /><Distribution counts={all.perf} /></>)}
    {chapter('Mente', <>Nos últimos 30 dias, você leu {plural(last30.pages, 'página')} e estudou por {fmtMin(last30.studyMin)}.</>,
      <><Stat label="Livros concluídos" value={all.books} /><Stat label="Páginas lidas" value={all.pages} format={n => num(Math.round(n))} /><Stat label="Tempo de estudo" value={all.studyMin} format={fmtMin} /></>,
      <><Bars title={`Páginas ${per}`} color="var(--violet)" format={n => num(n)} every={every} height={130} bars={bars(p => p.pages)} /><Bars title={`Tempo de estudo ${per}`} format={fmtMin} every={every} height={130} bars={bars(p => p.studyMin)} /><Ranks title="Assuntos mais estudados" rows={all.subjects} format={fmtMin} limit={5} /><Bars title={`Livros concluídos ${per}`} color="var(--violet)" whole format={n => num(n)} every={every} height={130} bars={bars(p => p.books)} /></>)}
    {chapter('Constância', <>Você fez registros em {last30.tracked} {last30.days === 1 ? 'de 1 dia' : `dos últimos ${last30.days} dias`}.</>,
      <><Stat label="Pontuação diária, 30 dias" value={(last30.score ?? 0) * 100} format={p100} /><Stat label="Hábitos cumpridos, 30 dias" value={(last30.habits ?? 0) * 100} format={n => last30.habits === null ? '–' : p100(n)} /><Stat label="Dias com registros" value={all.tracked} /><Stat label="Dias com todas as metas" value={all.complete} /></>,
      <><Bars title={`Pontuação diária ${per}`} color="var(--violet)" format={p100} every={every} height={130} bars={bars(p => (p.score ?? 0) * 100)} /><Bars title={`Hábitos cumpridos ${per}`} format={p100} every={every} height={130} bars={bars(p => p.to < p.from ? 0 : (p.habits ?? 0) * 100)} /></>)}
  </>
}

function Pager({ label, prev, next, canNext }: { label: string; prev: () => void; next: () => void; canNext: boolean }) {
  return <div className="pager wide"><button className="icon-btn" onClick={prev} aria-label="Anterior"><Icon name="left" /></button><h2>{label}</h2><button className="icon-btn" onClick={next} disabled={!canNext} aria-label="Próximo"><Icon name="right" /></button></div>
}
const AREA_TEXT = { water: 'Água', reading: 'Leitura', training: 'Treino', study: 'Estudo', habits: 'Hábitos' }

function DayView() {
  const { data, today } = useStore()
  const [day, setDay] = useState(today)
  const parts = dayParts(data, day), score = dayScore(data, day), prev = dayScore(data, addDays(day, -1)), list = entriesOn(data, day)
  const doneAt = completedAt(data, day)
  const fmt = (k: string, n: number) => k === 'water' ? fmtLitres(n) : k === 'reading' ? plural(n, 'página') : k === 'habits' ? num(n) : fmtMin(n)
  const met = parts.filter(p => p.ratio >= 1), sorted = [...parts].sort((a, b) => a.ratio - b.ratio)
  const summary = !list.length ? 'Nada foi registrado neste dia.' : [
    met.length === parts.length ? 'Todas as metas foram cumpridas.' : met.length ? `Metas cumpridas: ${met.map(p => AREA_TEXT[p.key].toLowerCase()).join(', ')}.` : 'Nenhuma meta foi cumprida.',
    met.length < parts.length ? `Mais distante da meta: ${AREA_TEXT[sorted[0].key].toLowerCase()}, com ${pct(sorted[0].ratio)}.` : '',
    prev !== null && score !== null && addDays(day, -1) >= firstDay(data)! ? `O dia anterior teve ${pct(prev)}.` : ''].join(' ')
  return <>
    <Pager label={day === today ? 'Hoje' : fmtLong(day)} prev={() => setDay(addDays(day, -1))} next={() => setDay(addDays(day, 1))} canNext={day < today} />
    <div className="report"><p className="report-score"><Counter value={(score ?? 0) * 100} /><small>%</small></p><p className="report-lead">{summary}</p></div>
    <Areas list={parts.map(p => ({ key: p.key, label: AREA_TEXT[p.key], ratio: p.ratio, prev: null, detail: `${fmt(p.key, p.done)} de ${fmt(p.key, p.goal)}` }))} />
    {doneAt && <p className="day-won"><Icon name="check" size={18} />Todas as metas do dia foram concluídas às {doneAt}.</p>}
    {list.length > 0 && <ol className="record flat">{list.map(e => <li key={e.id}><div><time className="mono">{e.at}</time><span><b>{e.text}</b>{e.detail && <small>{e.detail}</small>}</span></div></li>)}</ol>}
  </>
}

const Areas = ({ list }: { list: Area[] }) => (
  <ul className="areas">{list.map(a => <li key={a.key} data-kind={a.key}><span>{a.label}</span><i><motion.b initial={{ scaleX: 0 }} animate={{ scaleX: a.ratio }} transition={{ duration: 0.7, ease: EASE }} />{a.prev !== null && <em style={{ left: `${a.prev * 100}%` }} title={`Antes: ${pct(a.prev)}`} />}</i><span className="mono">{pct(a.ratio)}</span><small>{a.detail}</small></li>)}</ul>
)

function ReviewView({ kind }: { kind: 'week' | 'month' }) {
  const { data, today } = useStore()
  const start = (d: string) => kind === 'week' ? weekStart(d) : monthStart(d)
  const shift = (d: string, n: number) => kind === 'week' ? addDays(d, n * 7) : addMonths(d, n)
  const [at, setAt] = useState(start(today))
  const r = useMemo(() => review(data, kind, at, today), [data, kind, at, today])
  const current = at === start(today)
  const ofPrev = kind === 'week' ? 'da semana anterior' : 'do mês anterior', toPrev = kind === 'week' ? 'à semana anterior' : 'ao mês anterior'
  const label = kind === 'week' ? (current ? 'Esta semana' : `${fmtMedium(at).slice(0, 5)} a ${fmtMedium(addDays(at, 6))}`) : fmtMonth(at)
  const got = kind === 'month' ? milestones(data, today).filter(m => m.reached && m.reached >= r.cur.from && m.reached <= r.cur.to) : []
  const col = (title: string, items: string[], none: string) => <div><h3>{title}</h3>{items.length ? <ul>{items.map(i => <li key={i}>{i}</li>)}</ul> : <p className="quiet">{none}</p>}</div>
  const finished = data.books.filter(b => b.status === 'completed' && b.completed_on! >= r.cur.from && b.completed_on! <= r.cur.to)
  return <>
    <Pager label={label} prev={() => setAt(shift(at, -1))} next={() => setAt(shift(at, 1))} canNext={!current} />
    {!r.cur.tracked ? <Empty title="Nenhum registro neste período">As revisões são escritas somente com o que você registrou.</Empty> : <>
      <div className="report">
        <p className="report-score"><Counter value={(r.cur.score ?? 0) * 100} /><small>%</small></p>
        <p className="report-lead">{r.cur.score === null ? 'Nenhuma meta se aplicava.' : `Pontuação média ${r.cur.days === 1 ? 'de 1 dia' : `de ${r.cur.days} dias`}.`} {r.prev.score !== null && r.cur.score !== null && (() => { const d = Math.round((r.cur.score! - r.prev.score!) * 100); return d === 0 ? `Igual ${current ? 'aos mesmos dias ' + ofPrev : toPrev}.` : `${plural(Math.abs(d), 'ponto')} ${d > 0 ? 'acima' : 'abaixo'} ${current ? 'dos mesmos dias ' : ''}${ofPrev}.` })()}</p>
      </div>
      {kind === 'month' && <Bars title="Pontuação diária" color="var(--violet)" format={n => `${Math.round(n)}%`} every={5} bars={range(r.cur.from, r.cur.to).map(d => ({ key: d, label: String(Number(d.slice(8))), title: fmtMedium(d), value: (d < firstDay(data)! ? 0 : dayScore(data, d) ?? 0) * 100 }))} />}
      <div className="verdicts">
        {col('O que deu certo', r.text.good, 'Nenhuma área chegou a 80% da meta.')}
        {col('O que ficou de lado', r.text.neglected, 'Nenhuma área ficou abaixo de 40% da meta.')}
        {col('Merece atenção', r.text.focus, 'Todas as áreas chegaram a 80% da meta.')}
      </div>
      <Areas list={r.areas} />
      {r.areas.some(a => a.prev !== null) && <p className="quiet area-key">A marca vertical mostra {kind === 'week' ? 'a semana anterior' : 'o mês anterior'}.</p>}
      <h2 className="section">Em comparação com {current ? `os mesmos dias ${ofPrev}` : kind === 'week' ? 'a semana anterior' : 'o mês anterior'}</h2>
      <ul className="changes">{r.text.changes.map(c => { const d = c.delta === null ? null : Math.round(c.delta * 10) / 10; return <li key={c.label}><span>{c.label}</span><b className="mono">{c.now}</b><span className="mono" data-dir={d === null || d === 0 ? 0 : d > 0 ? 1 : -1}>{d === null ? 'sem dados anteriores' : d === 0 ? 'sem mudança' : `${d > 0 ? '+' : '−'}${c.unit === 'min' ? fmtMin(Math.abs(d)) : `${num(Math.abs(d), 1)}${c.unit && ' ' + c.unit}`}`}</span></li> })}</ul>
      {kind === 'month' && <div className="split even">
        <Ranks title="Assuntos estudados" rows={r.cur.subjects} format={fmtMin} />
        <Ranks title="Grupos musculares treinados" color="var(--violet)" rows={r.cur.muscles} format={n => plural(n, 'treino')} />
      </div>}
      {kind === 'month' && (got.length > 0 || finished.length > 0) && <><h2 className="section">Conquistas</h2><ul className="lines">{finished.map(b => <li key={b.id}><time className="mono">{fmtShort(b.completed_on!)}</time><div><b>Livro concluído: {b.title}</b><small>{b.author}</small></div></li>)}{got.map(m => <li key={m.label}><time className="mono">{fmtShort(m.reached!)}</time><div><b>{m.label}</b></div></li>)}</ul></>}
    </>}
  </>
}

function Records() {
  const { data, today } = useStore()
  const list = useMemo(() => milestones(data, today), [data, today]), bests = personalBests(data)
  const got = list.filter(m => m.reached).sort((a, b) => a.reached! < b.reached! ? 1 : -1), next = list.filter(m => !m.reached)
  return <>
    <h2 className="section">Melhores marcas</h2>
    <dl className="bests">{bests.map(b => <div key={b.label}><dd>{b.value}</dd><dt>{b.label}<small className="mono">{fmtMedium(b.day)}</small></dt></div>)}</dl>
    <div className="split even">
      <div><h2 className="section">Marcos alcançados</h2>{got.length ? <ul className="lines">{got.map(m => <li key={m.label}><time className="mono">{fmtMedium(m.reached!)}</time><div><b>{m.label}</b></div></li>)}</ul> : <p className="quiet">Os primeiros estão perto. Veja os próximos.</p>}</div>
      <div><h2 className="section">Próximos</h2><ul className="nexts">{next.map(m => <li key={m.label}><span>{m.label}</span><span className="mono">{num(m.value, m.unit === 'hours' || m.unit === 'litres' ? 1 : 0)} / {num(m.target)}</span><i><motion.b initial={{ scaleX: 0 }} animate={{ scaleX: m.value / m.target }} transition={{ duration: 0.8, ease: EASE }} /></i></li>)}</ul></div>
    </div>
  </>
}
