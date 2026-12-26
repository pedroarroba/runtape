import { AnimatePresence, motion } from 'motion/react'
import { useId, useState, type ReactNode } from 'react'
import { addDays, dec, fmtLitres, fmtLong, fmtMin, nowClock, plural, relDay, uid } from '../lib/dates'
import { entriesOn, PERF } from '../lib/entries'
import { activeHabits, average, completedAt, currentPage, dayProgress, goalOn, isComplete, scores, streak, sum, trackedDays, type Part } from '../lib/metrics'
import { useStore } from '../lib/store'
import { Icon, type IconName } from '../ui/Brand'
import { Lanes } from '../ui/Backdrop'
import { Counter, EASE, RowActions } from '../ui/bits'
import { RAMP, shade } from '../ui/charts'
import { Cover } from '../ui/Cover'
import { Meter, useEditEntry, useForms } from '../ui/forms'
import { ProgressLane } from '../ui/Progress'

const greet = (h: number) => h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
const LABEL = { water: 'água', reading: 'leitura', training: 'treino', study: 'estudo', habits: 'hábitos' }
const list = (a: string[]) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} e ${a[a.length - 1]}`

/** Two related areas in one card. The essentials are always there; the rest opens on a tap anywhere outside a button. */
function Block({ title, children, detail }: { title: string; children: ReactNode; detail: ReactNode }) {
  const [open, setOpen] = useState(false), id = useId()
  return (
    <section className="block" data-open={open || undefined}>
      <h2><button className="block-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(o => !o)}>{title}<span className="chev"><Icon name="down" size={18} /></span></button></h2>
      {children}
      <div id={id}><AnimatePresence initial={false}>{open && (
        <motion.div className="block-more" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.38, ease: EASE }}><div>{detail}</div></motion.div>)}
      </AnimatePresence></div>
    </section>
  )
}

function Line({ icon, name, value, note, part, action, onAction }: { icon: IconName; name: string; value: ReactNode; note: string; part?: Part; action: string; onAction: () => void }) {
  const met = !!part && part.ratio >= 1
  return (
    <div className="line" data-met={met || undefined}>
      <span className="disc"><Icon name={icon} /></span>
      <div>
        <p className="line-top"><span>{name}</span><b className="mono">{value}</b></p>
        {part && <i className="thin"><motion.b initial={{ width: 0 }} animate={{ width: `${part.ratio * 100}%` }} transition={{ duration: 0.8, ease: EASE }} /></i>}
        <p className="line-note">{met && <Icon name="check" size={14} />}{note}</p>
      </div>
      <motion.button className="round" aria-label={action} title={action} onClick={onAction} whileTap={{ scale: 0.86 }}><Icon name="plus" /></motion.button>
    </div>
  )
}

export default function Today({ go }: { go: (r: string) => void }) {
  const { data, profile, today, clock, put, drop, celebrate } = useStore()
  const open = useForms(), edit = useEditEntry(go)
  const [log, setLog] = useState(false)
  const progress = dayProgress(data, today), { parts, met, total, ratio, underway } = progress
  const part = (k: Part['key']) => parts.find(p => p.key === k)
  const entries = entriesOn(data, today), goal = goalOn(data, today), doneAt = completedAt(data, today)
  const on = <T extends { day: string }>(a: T[]) => a.filter(x => x.day === today)
  const drinks = on(data.water_records), water = sum(drinks, x => x.ml)
  const pages = sum(on(data.reading_sessions), x => x.pages)
  const studied = on(data.study_sessions), study = sum(studied, x => x.minutes)
  const trainedToday = on(data.training_sessions), trained = sum(trainedToday, x => x.minutes)
  const latest = <T extends { day: string; at: string }>(a: T[]) => [...a].sort((a, b) => (a.day + a.at < b.day + b.at ? 1 : -1))
  const reading = data.books.filter(b => b.status === 'reading')
  const book = reading.find(b => b.id === latest(data.reading_sessions).find(r => reading.some(x => x.id === r.book_id))?.book_id) ?? reading[0]
  const lastTraining = latest(data.training_sessions), lastStudy = latest(data.study_sessions)
  const recent = scores(data, addDays(today, -13), today)
  const past = average(scores(data, addDays(today, -30), addDays(today, -1)).map(s => s.score))
  const run = streak(trackedDays(data), today)
  const habits = activeHabits(data, today), done = new Map(on(data.habit_completions).map(c => [c.habit_id, c]))
  const left = parts.filter(p => p.ratio < 1).map(p => LABEL[p.key])
  const unset = !data.daily_goals.length
  const addWater = (ml: number) => put('water_records', { id: uid(), day: today, at: nowClock(), ml })
  const waterPart = part('water'), readPart = part('reading'), trainPart = part('training'), studyPart = part('study')
  const written = data.journal_entries.some(j => j.day === today)

  return (
    <div className="page today">
      <header className="today-head">
        <p className="date">{fmtLong(today)}</p>
        <h1>{greet(Number(clock.slice(0, 2)))}{profile.name ? `, ${profile.name.split(' ')[0]}` : ''}</h1>
      </header>

      <section className="hero" aria-label="Progresso do dia" data-done={ratio === 1 || undefined}>
        <Lanes className="hero-lanes" n={5} />
        {ratio === null ? <>
          <h2>{unset ? 'O que você quer cumprir todos os dias?' : 'Nenhuma meta para hoje'}</h2>
          <p className="hero-note">{unset ? 'Escolha suas metas, e o progresso do dia aparece aqui.' : 'O que você registrar continua contando no seu histórico.'}</p>
          <p><button className="btn" onClick={() => go('options')}>{unset ? 'Escolher metas' : 'Ver metas'}</button></p>
        </> : <>
          <div className="hero-top">
            <p className="hero-pct"><Counter value={ratio * 100} /><small>%</small></p>
            <p className="hero-count"><b><Counter value={met} /> de {total}</b> {total === 1 ? 'meta concluída' : 'metas concluídas'}</p>
          </div>
          <ProgressLane progress={progress} />
          <div className="hero-foot">
            <AnimatePresence mode="wait" initial={false}><motion.p key={left.join() + ratio} className="hero-note" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
              {ratio === 1 ? `Dia completo às ${doneAt}.` : `${left.length === 1 ? 'Falta' : 'Faltam'} ${list(left)}.`}
            </motion.p></AnimatePresence>
            {ratio === 1 ? <button className="text-btn" onClick={celebrate}>Rever a mensagem do dia</button> : unset ? <button className="text-btn" onClick={() => go('options')}>Escolher outras metas</button> : underway > ratio && <span className="hero-key"><i />em andamento</span>}
          </div>
        </>}
      </section>

      <div className="blocks">
        <Block title="Leitura e água" detail={<>
          <div className="more-book">{book ? <><Cover book={book} size="sm" /><div><b>{book.title}</b><span>{book.author}</span><span>Página {currentPage(data, book)} de {book.total_pages}</span></div></> : <p>Nenhum livro em leitura. Cadastre o que está na sua cabeceira.</p>}</div>
          {drinks.length > 0 && <ul className="more-drinks" aria-label="Água registrada hoje">{drinks.map(x => <li key={x.id}><time>{x.at}</time>{x.ml} ml</li>)}</ul>}
          <div className="more-go"><button className="btn soft small" onClick={() => addWater(500)}>+500 ml</button><button className="btn soft small" onClick={() => open({ form: 'water' })}>Outra quantidade</button><button className="text-btn" onClick={() => go('reading')}>Abrir leitura</button><button className="text-btn" onClick={() => go('water')}>Abrir água</button></div>
        </>}>
          <Line icon="reading" name="Leitura" part={readPart} value={<><Counter value={pages} />{readPart ? ` / ${readPart.goal}` : ''} pág.</>} action="Adicionar páginas" onAction={() => open({ form: 'reading', book: book?.id })}
            note={readPart && readPart.ratio >= 1 ? 'Meta concluída' : book ? book.title : 'Nenhum livro em leitura'} />
          <Line icon="water" name="Água" part={waterPart} value={<><Counter value={water / 1000} format={n => dec(n, 2)} />{waterPart ? ` / ${dec(waterPart.goal / 1000, waterPart.goal % 100 ? 2 : 1)}` : ''} L</>} action="Adicionar 250 ml de água" onAction={() => addWater(250)}
            note={!waterPart ? 'Sem meta definida' : waterPart.ratio >= 1 ? 'Meta concluída' : `Faltam ${fmtLitres(waterPart.goal - water)}`} />
        </Block>

        <Block title="Treino e estudo" detail={<>
          {lastTraining.length ? <ul className="more-list-lines">{lastTraining.slice(0, 3).map(t => <li key={t.id}><Meter p={t.performance} /><span><b>{t.type}</b>{relDay(t.day, today)}, {PERF[t.performance].toLowerCase()}</span><span className="mono">{fmtMin(t.minutes)}</span></li>)}</ul> : <p>Nenhum treino registrado ainda.</p>}
          {lastStudy.length ? <ul className="more-list-lines">{lastStudy.slice(0, 2).map(s => <li key={s.id}><Icon name="study" size={18} /><span><b>{s.topic || s.subject}</b>{relDay(s.day, today)}{s.topic && `, ${s.subject}`}</span><span className="mono">{fmtMin(s.minutes)}</span></li>)}</ul> : <p>Nenhuma sessão de estudo registrada ainda.</p>}
          <div className="more-go"><button className="text-btn" onClick={() => go('training')}>Abrir treino</button><button className="text-btn" onClick={() => go('study')}>Abrir estudo</button></div>
        </>}>
          <Line icon="training" name="Treino" part={trainPart} value={<><Counter value={trained} />{trainPart ? ` / ${trainPart.goal}` : ''} min</>} action="Registrar treino" onAction={() => open({ form: 'training' })}
            note={trainPart && trainPart.ratio >= 1 ? 'Meta concluída' : trainedToday.length ? [...new Set(trainedToday.map(t => t.type))].join(', ') : trainPart ? 'Ainda sem treino' : unset || !goal.training_minutes ? 'Sem meta definida' : 'Dia de descanso'} />
          <Line icon="study" name="Estudo" part={studyPart} value={<><Counter value={study} />{studyPart ? ` / ${studyPart.goal}` : ''} min</>} action="Registrar sessão de estudo" onAction={() => open({ form: 'study' })}
            note={studyPart && studyPart.ratio >= 1 ? 'Meta concluída' : study ? [...new Set(studied.map(s => s.subject))].join(', ') : studyPart ? 'Ainda sem estudo' : 'Sem meta definida'} />
        </Block>

        <section className="block habits-block">
          <h2>Hábitos <button className="text-btn" onClick={() => go('habits')}>Ver hábitos</button></h2>
          {habits.length ? <ul className="ticks">{habits.map(h => {
            const c = done.get(h.id)
            return <li key={h.id}><motion.button layout="position" whileTap={{ scale: 0.96 }} aria-pressed={!!c} onClick={() => c ? drop('habit_completions', c.id, 'Registro do hábito excluído') : put('habit_completions', { id: uid(), habit_id: h.id, day: today, at: nowClock() })}><i>{c && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}><Icon name="check" size={14} /></motion.span>}</i>{h.name}</motion.button></li>
          })}</ul> : <p className="quiet">Pequenas coisas que você quer repetir. <button className="text-btn" onClick={() => open({ form: 'habit' })}>Criar um hábito</button></p>}
          <button className="journal-nudge" onClick={() => go('journal')}><Icon name="journal" /><span>{written ? 'Continuar o diário de hoje' : 'Escrever sobre hoje'}</span><Icon name="right" size={18} /></button>
        </section>

        <section className="block overview">
          <h2>Visão geral <button className="text-btn" onClick={() => go('analytics')}>Ver estatísticas</button></h2>
          <div className="fortnight" role="img" aria-label={`Pontuação dos últimos 14 dias: ${recent.map(r => r.score === null ? 'sem registro' : Math.round(r.score * 100) + '%').join(', ')}`}>
            {recent.map(r => { const full = r.score !== null && isComplete(data, r.day); return <i key={r.day} title={`${fmtLong(r.day)}: ${r.score === null ? 'antes do seu primeiro registro' : Math.round(r.score * 100) + '%'}`}><motion.b initial={{ height: 0 }} animate={{ height: `${(r.score ?? 0) * 100}%` }} transition={{ duration: 0.6, ease: EASE }} style={{ background: full ? 'var(--gold)' : shade(RAMP.violet, Math.max(0.45, r.score ?? 0)) }} /></i> })}
          </div>
          <dl><div><dd><Counter value={run.current} /></dd><dt>{run.current === 1 ? 'dia seguido' : 'dias seguidos'}</dt></div>{past !== null && <div><dd><Counter value={past * 100} />%</dd><dt>de média no último mês</dt></div>}</dl>
        </section>
      </div>

      <section className="day-log">
        <button className="day-log-toggle" aria-expanded={log} onClick={() => setLog(l => !l)}><span>Registros de hoje</span><b className="mono">{entries.length}</b><span className="chev"><Icon name="down" size={18} /></span></button>
        <AnimatePresence initial={false}>{log && <motion.div className="day-log-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.38, ease: EASE }}>
          {entries.length ? <ol className="record">
            <AnimatePresence initial={false}>{entries.map(e => (
              <motion.li key={e.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                <div><time className="mono">{e.at}</time><span><b>{e.text}</b>{e.detail && <small>{e.detail}</small>}</span>
                  <RowActions label={e.text} onEdit={() => edit(e)} onDelete={() => drop(e.table, e.id, 'Registro excluído')} /></div>
              </motion.li>))}
            </AnimatePresence>
            {doneAt && <li className="won"><div><time className="mono">{doneAt}</time><span><b>Todas as metas do dia concluídas</b></span></div></li>}
          </ol> : <p className="quiet">O que você registrar hoje aparece aqui, na ordem em que aconteceu.</p>}
        </motion.div>}</AnimatePresence>
      </section>
      <p className="sr">{plural(entries.length, 'registro')}, {fmtMin(trained + study)} de treino e estudo</p>
    </div>
  )
}
