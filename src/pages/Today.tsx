import { AnimatePresence, motion } from 'motion/react'
import { uid, addDays, fmtLitres, fmtLong, fmtMin, dec, nowClock, plural } from '../lib/dates'
import { entriesOn } from '../lib/entries'
import { activeHabits, average, currentPage, dayParts, dayScore, firstDay, goalOn, scores, streak, sum, trackedDays } from '../lib/metrics'
import { useStore } from '../lib/store'
import { Icon } from '../ui/Brand'
import { Counter, EASE, Empty, RowActions } from '../ui/bits'
import { RAMP, shade } from '../ui/charts'
import { Deck } from '../ui/Deck'
import { Meter, useEditEntry, useForms } from '../ui/forms'
import { Tank } from '../ui/Tank'

const greet = (h: number) => h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
const LABEL = { water: 'água', reading: 'leitura', training: 'treino', study: 'estudo', habits: 'hábitos' }

export default function Today({ go }: { go: (r: string) => void }) {
  const { data, profile, today, clock, pulse, put, drop } = useStore()
  const open = useForms(), edit = useEditEntry(go)
  const parts = dayParts(data, today), score = dayScore(data, today), entries = entriesOn(data, today), goal = goalOn(data, today)
  const water = sum(data.water_records.filter(x => x.day === today), x => x.ml)
  const pages = sum(data.reading_sessions.filter(x => x.day === today), x => x.pages)
  const study = sum(data.study_sessions.filter(x => x.day === today), x => x.minutes)
  const trainedToday = data.training_sessions.filter(x => x.day === today), trained = sum(trainedToday, x => x.minutes)
  const trainingDue = parts.some(p => p.key === 'training')
  const lastReading = [...data.reading_sessions].sort((a, b) => (a.day + a.at < b.day + b.at ? 1 : -1))
  const reading = data.books.filter(b => b.status === 'reading')
  const book = reading.find(b => b.id === lastReading.find(r => reading.some(x => x.id === r.book_id))?.book_id) ?? reading[0]
  const last = [...data.training_sessions].sort((a, b) => (a.day + a.at < b.day + b.at ? -1 : 1)).slice(-9)
  const recent = scores(data, addDays(today, -13), today), first = firstDay(data)
  const past = average(scores(data, addDays(today, -30), addDays(today, -1)).map(s => s.score))
  const run = streak(trackedDays(data), today)
  const habits = activeHabits(data, today), done = new Map(data.habit_completions.filter(c => c.day === today).map(c => [c.habit_id, c]))
  const left = parts.filter(p => p.ratio < 1)
  const note = score === null ? 'Nenhuma meta para hoje' : !left.length ? 'O dia está gravado' : score === 0 ? 'Nada registrado ainda' : left.length > 2 ? `${parts.length - left.length} de ${parts.length} metas concluídas` : `${left.length === 1 ? 'Falta' : 'Faltam'}: ${left.map(p => LABEL[p.key]).join(' e ')}`
  const addWater = (ml: number) => put('water_records', { id: uid(), day: today, at: nowClock(), ml })

  return (
    <div className="page today">
      <header className="today-head">
        <div>
          <p className="mono date">{fmtLong(today)}</p>
          <h1>{greet(Number(clock.slice(0, 2)))}{profile.name ? `, ${profile.name.split(' ')[0]}` : ''}</h1>
        </div>
        <div className="consistency">
          <div className="fortnight" role="img" aria-label={`Pontuação dos últimos 14 dias: ${recent.map(r => r.score === null ? 'sem registro' : Math.round(r.score * 100) + '%').join(', ')}`}>
            {recent.map(r => <i key={r.day} title={`${fmtLong(r.day)}: ${r.score === null ? 'antes do seu primeiro registro' : Math.round(r.score * 100) + '%'}`}><motion.b initial={{ height: 0 }} animate={{ height: `${(r.score ?? 0) * 100}%` }} transition={{ duration: 0.6, ease: EASE }} style={{ background: shade(RAMP.brown, Math.max(0.5, r.score ?? 0)) }} /></i>)}
          </div>
          <p><b className="mono">{run.current}</b> {run.current === 1 ? 'dia seguido' : 'dias seguidos'}{past !== null && <> <span>Média do último mês: <b className="mono">{Math.round(past * 100)}%</b></span></>}</p>
        </div>
      </header>

      <Deck progress={score} pulse={pulse} entries={entries} clock={clock} note={note} />

      <section className="quads" aria-label="Hoje, por área">
        <article className="quad q-water">
          <Tank level={goal.water_ml ? water / goal.water_ml : 0} tone="card" />
          <button className="quad-link" onClick={() => go('water')}><h2>Água</h2></button>
          <p className="big"><Counter value={water / 1000} format={n => dec(n, 2)} /><small>L</small></p>
          <p className="sub">{goal.water_ml ? water >= goal.water_ml ? 'Meta atingida' : `Faltam ${fmtLitres(goal.water_ml - water)}` : 'Sem meta definida'}</p>
          <button className="btn" onClick={() => addWater(250)}>Adicionar 250 ml</button>
        </article>
        <article className="quad q-reading">
          <button className="quad-link" onClick={() => go('reading')}><h2>Leitura</h2></button>
          <p className="big"><Counter value={pages} /><small>{goal.reading_pages ? `/ ${goal.reading_pages} ${goal.reading_pages === 1 ? 'página' : 'páginas'}` : pages === 1 ? 'página' : 'páginas'}</small></p>
          <p className="sub">{book ? book.title : 'Nenhum livro em leitura'}</p>
          <div className="page-edges" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <motion.i key={i} animate={{ background: book && i / 28 < currentPage(data, book) / book.total_pages ? '#7E6552' : '#CFC0AD' }} transition={{ duration: 0.3, delay: i * 0.012 }} />)}</div>
          <button className="btn" onClick={() => open({ form: 'reading', book: book?.id })}>Adicionar páginas</button>
        </article>
        <article className="quad q-training">
          <button className="quad-link" onClick={() => go('training')}><h2>Treino</h2></button>
          <p className="big"><Counter value={trained} /><small>{trainingDue ? `/ ${goal.training_minutes} min` : 'min'}</small></p>
          <p className="sub">{trainedToday.length ? trainedToday.map(t => t.type).join(', ') : trainingDue ? 'Ainda sem treino' : 'Dia de descanso'}</p>
          <div className="levels" aria-label={last.length === 1 ? 'Último treino' : `Últimos ${last.length} treinos`} role="img">{last.map(t => <Meter key={t.id} p={t.performance} />)}</div>
          <button className="btn" onClick={() => open({ form: 'training' })}>Registrar treino</button>
        </article>
        <article className="quad q-study">
          <button className="quad-link" onClick={() => go('study')}><h2>Estudo</h2></button>
          <p className="big"><Counter value={study} /><small>{goal.study_minutes ? `/ ${goal.study_minutes} min` : 'min'}</small></p>
          <p className="sub">{study ? [...new Set(data.study_sessions.filter(s => s.day === today).map(s => s.subject))].join(', ') : 'Ainda sem estudo'}</p>
          <svg viewBox="0 0 120 64" className="dial" aria-hidden="true">
            {Array.from({ length: 31 }, (_, i) => { const a = Math.PI + i / 30 * Math.PI, on = goal.study_minutes > 0 && study > 0 && i / 30 <= study / goal.study_minutes; return <motion.line key={i} x1={60 + 44 * Math.cos(a)} y1={60 + 44 * Math.sin(a)} x2={60 + 56 * Math.cos(a)} y2={60 + 56 * Math.sin(a)} animate={{ stroke: on ? '#3C5363' : '#B4B4AF', strokeWidth: on ? 2.6 : 1.2 }} transition={{ delay: i * 0.012 }} /> })}
          </svg>
          <button className="btn" onClick={() => open({ form: 'study' })}>Registrar sessão</button>
        </article>
      </section>

      <div className="today-lower">
        <section>
          <h2 className="section">Registros de hoje</h2>
          {entries.length ? (
            <ol className="record">
              <AnimatePresence initial={false}>
                {entries.map(e => (
                  <motion.li key={e.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                    <div><time className="mono">{e.at}</time><span><b>{e.text}</b>{e.detail && <small>{e.detail}</small>}</span>
                      <RowActions label={e.text} onEdit={() => edit(e)} onDelete={() => drop(e.table, e.id, 'Registro excluído')} /></div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          ) : <Empty title={first ? 'A fita está em branco' : 'Seu primeiro dia começa aqui'} action="Adicionar um copo de água" onAction={() => addWater(250)}>{first ? 'O que você registrar hoje aparece aqui, na ordem em que aconteceu.' : 'Registre uma atividade. Ela aparece na fita acima, no horário em que aconteceu, e os rolos começam a girar.'}</Empty>}
        </section>
        <section>
          <h2 className="section">Hábitos <button className="text-btn" onClick={() => go('habits')}>Ver hábitos</button></h2>
          {habits.length ? <ul className="punches">{habits.map(h => {
            const c = done.get(h.id)
            return <li key={h.id}><button aria-pressed={!!c} onClick={() => c ? drop('habit_completions', c.id, 'Registro do hábito excluído') : put('habit_completions', { id: uid(), habit_id: h.id, day: today, at: nowClock() })}><i>{c && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}><Icon name="check" size={15} /></motion.span>}</i><span>{h.name}</span>{c && <time className="mono">{c.at}</time>}</button></li>
          })}</ul> : <Empty title="Nenhum hábito ainda" action="Novo hábito" onAction={() => open({ form: 'habit' })}>Pequenas coisas que você quer repetir. Cada uma ganha a sua própria tira de fita.</Empty>}
          <button className="journal-nudge" onClick={() => go('journal')}><span>{data.journal_entries.some(j => j.day === today) ? 'Continuar o diário de hoje' : 'Escrever sobre hoje'}</span><Icon name="journal" /></button>
        </section>
      </div>
      <p className="sr">{plural(entries.length, 'registro')}, {fmtMin(trained + study)} de treino e estudo</p>
    </div>
  )
}
