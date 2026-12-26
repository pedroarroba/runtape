import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { addMonths, dec, diffDays, fmtMedium, fmtMin, fmtMonth, fmtMonthShort, monthStart, num, plural, relDay } from '../lib/dates'
import { currentPage, streak, sum } from '../lib/metrics'
import { useStore } from '../lib/store'
import type { Book } from '../lib/types'
import { EASE, Empty, RowActions, Stars, Stat, Tabs } from '../ui/bits'
import { Bars } from '../ui/charts'
import { Cover, toneOf } from '../ui/Cover'
import { useForms } from '../ui/forms'

const spineHeight = (b: Book) => 176 + [...b.title].reduce((s, c) => s + c.charCodeAt(0), 0) % 52

export default function Reading() {
  const { data, today, put, drop, dropForever, say } = useStore()
  const open = useForms()
  const [tab, setTab] = useState<'now' | 'library'>('now')
  const [picked, setPicked] = useState<string | null>(null)
  const [shown, setShown] = useState(8)
  const reading = data.books.filter(b => b.status === 'reading'), paused = data.books.filter(b => b.status === 'paused')
  const done = data.books.filter(b => b.status === 'completed').sort((a, b) => a.completed_on! < b.completed_on! ? 1 : -1)
  const sel = done.find(b => b.id === picked) ?? done[0]
  const s = data.reading_sessions, pages = sum(s, x => x.pages)
  const first = s.reduce((m, x) => x.day < m ? x.day : m, today)
  const run = streak(new Set(s.map(x => x.day)), today)
  const months = Array.from({ length: 12 }, (_, i) => addMonths(monthStart(today), i - 11))
  const title = new Map(data.books.map(b => [b.id, b.title]))
  const move = async (b: Book, status: 'reading' | 'paused') => { if (await put('books', { ...b, status, completed_on: null, started_on: b.started_on ?? today })) say(status === 'paused' ? `${b.title}: leitura pausada` : `${b.title}: leitura retomada`) }
  const remove = (b: Book) => { const n = s.filter(x => x.book_id === b.id).length; open({ form: 'confirm', title: 'Excluir este livro?', action: 'Excluir livro', body: `${b.title} será excluído para sempre, junto com as citações${n ? ` e ${n === 1 ? 'a sessão de leitura registrada' : `as ${n} sessões de leitura registradas`}` : ''}.`, run: () => dropForever('books', [b.id]) }) }
  const pace = (b: Book) => {
    if (!b.finish_by) return null
    const left = b.total_pages - currentPage(data, b), d = diffDays(b.finish_by, today) + 1
    return d < 1 ? `A meta era ${fmtMedium(b.finish_by)}. ${left === 1 ? 'Falta' : 'Faltam'} ${plural(left, 'página')}.` : `${plural(Math.ceil(left / d), 'página')} por dia para terminar até ${fmtMedium(b.finish_by)}.`
  }
  const card = (b: Book) => {
    const at = currentPage(data, b), r = at / b.total_pages
    return (
      <motion.article key={b.id} layout className="open-book" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <Cover book={b} size="lg" />
        <div>
          <h3>{b.title}</h3><p className="by">{b.author}</p>
          <p className="big"><b className="mono">{at}</b><small>de {plural(b.total_pages, 'página')}, {Math.floor(r * 100)}%</small></p>
          <div className="bookmark" role="progressbar" aria-valuenow={Math.floor(r * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso em ${b.title}`}><motion.i initial={{ width: 0 }} animate={{ width: `${r * 100}%` }} transition={{ duration: 0.9, ease: EASE }} /></div>
          <p className="quiet">{b.started_on && `Início: ${fmtMedium(b.started_on)}. `}{pace(b) ?? 'Sem data para terminar.'}</p>
          <div className="actions">
            {b.status === 'reading' ? <><button className="btn" onClick={() => open({ form: 'position', book: b })}>Atualizar página</button><button className="btn quiet" onClick={() => open({ form: 'reading', book: b.id })}>Adicionar sessão</button><button className="btn quiet" onClick={() => move(b, 'paused')}>Pausar</button></>
              : <button className="btn" onClick={() => move(b, 'reading')}>Retomar</button>}
            <button className="btn quiet" onClick={() => open({ form: 'finish', book: b })}>Concluir</button>
            <RowActions label={b.title} onEdit={() => open({ form: 'book', row: b })} onDelete={() => remove(b)} />
          </div>
        </div>
      </motion.article>
    )
  }
  return (
    <div className="page reading">
      <header className="page-head"><h1>Leitura</h1><button className="btn" onClick={() => open({ form: 'book', status: tab === 'library' ? 'completed' : 'reading' })}>Cadastrar livro</button></header>
      <Tabs id="reading" tabs={[['now', `Lendo agora (${reading.length})`], ['library', `Minha biblioteca (${done.length})`]]} value={tab} onChange={setTab} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0, x: tab === 'now' ? -16 : 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.28, ease: EASE }}>
          {tab === 'now' ? <>
            {reading.length ? <div className="open-books">{reading.map(card)}</div> : <Empty title="Nenhum livro em leitura" action="Cadastrar livro" onAction={() => open({ form: 'book' })}>Cadastre o livro que está na sua cabeceira, com a página em que você parou.</Empty>}
            {paused.length > 0 && <><h2 className="section">Pausados</h2><div className="open-books paused">{paused.map(card)}</div></>}
          </> : done.length ? <>
            <div className="shelf-scroll"><div className="shelf" role="group" aria-label="Livros concluídos">
              {done.map((b, i) => { const [bg, ink] = toneOf(b); return (
                <motion.button key={b.id} aria-pressed={b.id === sel.id} aria-label={`${b.title}, ${b.author}`} onClick={() => setPicked(b.id)} style={{ background: bg, color: ink, height: spineHeight(b), width: Math.max(34, Math.min(68, 22 + b.total_pages / 13)) }}
                  initial={{ y: 30, opacity: 0 }} animate={{ y: b.id === sel.id ? -14 : 0, opacity: 1 }} whileHover={{ y: b.id === sel.id ? -14 : -7 }} transition={{ duration: 0.4, delay: Math.min(i * 0.03, 0.4) * (picked ? 0 : 1), ease: EASE }}><span>{b.title}</span></motion.button>) })}
            </div></div>
            <AnimatePresence mode="wait" initial={false}><motion.article key={sel.id} className="finished" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
              <Cover book={sel} size="lg" />
              <div>
                <h3>{sel.title}</h3><p className="by">{sel.author}</p>
                <Stars value={sel.rating} />
                <p className="quiet">Conclusão: {fmtMedium(sel.completed_on!)}, <span className="mono">{num(sel.total_pages)}</span> {sel.total_pages === 1 ? 'página' : 'páginas'}</p>
                {sel.review ? <p className="review">{sel.review}</p> : <p className="quiet">Nenhuma resenha ainda.</p>}
                <div className="actions"><button className="btn quiet" onClick={() => open({ form: 'book', row: sel })}>Editar avaliação e resenha</button><button className="btn quiet" onClick={() => move(sel, 'reading')}>Ler de novo</button><RowActions label={sel.title} onDelete={() => remove(sel)} /></div>
              </div>
              <div className="quotes">
                <h4>Citações favoritas</h4>
                {data.book_quotes.filter(q => q.book_id === sel.id).map(q => <blockquote key={q.id}><p>{q.text}</p><footer>{q.page !== null && <span className="mono">p. {q.page}</span>}<RowActions label="citação" onEdit={() => open({ form: 'quote', row: q, book: sel.id })} onDelete={() => drop('book_quotes', q.id, 'Citação excluída')} /></footer></blockquote>)}
                <button className="text-btn" onClick={() => open({ form: 'quote', book: sel.id })}>Adicionar citação</button>
              </div>
            </motion.article></AnimatePresence>
          </> : <Empty title="A estante está vazia" action="Adicionar livro concluído" onAction={() => open({ form: 'book', status: 'completed' })}>Os livros concluídos ficam aqui. Quanto mais páginas, mais grossa a lombada.</Empty>}
        </motion.div>
      </AnimatePresence>
      <section>
        <h2 className="section">Sua leitura até aqui</h2>
        <dl className="stats">
          <Stat label="Livros concluídos" value={done.length} />
          <Stat label="Páginas lidas" note="em sessões registradas" value={pages} format={n => num(Math.round(n))} />
          <Stat label="Páginas por dia" note="desde a primeira sessão" value={s.length ? pages / (diffDays(today, first) + 1) : 0} format={n => dec(n, 1)} />
          <Stat label="Dias seguidos" note={`recorde: ${run.best}`} value={run.current} />
        </dl>
        <Bars title="Páginas por mês" format={n => num(n)} color="var(--violet)" every={1} bars={months.map(m => ({ key: m, label: fmtMonthShort(m), title: fmtMonth(m), value: sum(s.filter(x => x.day.startsWith(m.slice(0, 7))), x => x.pages) }))} />
      </section>
      <section>
        <h2 className="section">Sessões de leitura</h2>
        {s.length ? <ul className="lines">{[...s].sort((a, b) => a.day + a.at < b.day + b.at ? 1 : -1).slice(0, shown).map(r => (
          <li key={r.id}><time className="mono">{relDay(r.day, today)}<small>{r.at}</small></time><div><b>{plural(r.pages, 'página')}</b>{r.minutes ? ` em ${fmtMin(r.minutes)}` : ''}<small>{title.get(r.book_id)}</small>{r.notes && <p>{r.notes}</p>}</div><RowActions label="sessão" onEdit={() => open({ form: 'reading', row: r })} onDelete={() => drop('reading_sessions', r.id, 'Sessão excluída')} /></li>))}
        </ul> : <p className="quiet">As sessões aparecem aqui, com as suas observações.</p>}
        {s.length > shown && <button className="text-btn" onClick={() => setShown(n => n + 20)}>Ver sessões anteriores</button>}
      </section>
    </div>
  )
}
