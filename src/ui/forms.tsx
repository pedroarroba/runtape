import { AnimatePresence } from 'motion/react'
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { fmtMedium, minutesOf, nowClock, plural, uid } from '../lib/dates'
import type { Entry } from '../lib/entries'
import { currentPage } from '../lib/metrics'
import { useStore } from '../lib/store'
import type { Book, Exercise, Habit, HabitDone, Note, NoteKind, Performance, Quote, Reading, Study, Training, Water } from '../lib/types'
import { Icon } from './Brand'
import { Chips, Field, Form, Num, Scale, Sheet, Stars } from './bits'
import { Cover, readCover, TONES } from './Cover'

export const TRAINING_TYPES = ['Peito', 'Costas', 'Ombros', 'Braços', 'Pernas', 'Abdômen', 'Cardio', 'Corpo inteiro', 'Outro']
export const MUSCLES = ['Peito', 'Costas', 'Ombros', 'Braços', 'Pernas', 'Glúteos', 'Abdômen', 'Corpo inteiro']
export const SUBJECTS = ['Programação', 'Inteligência artificial', 'Engenharia de software', 'Idiomas', 'Negócios', 'Finanças', 'Desenvolvimento pessoal', 'Outro']
const METHODS = ['Leitura', 'Videoaula', 'Prática', 'Recordação ativa', 'Projeto', 'Aula']
export const NOTE_KINDS: Record<NoteKind, string> = { concept: 'Conceito', idea: 'Ideia', lesson: 'Lição', question: 'Pergunta', research: 'Pesquisar depois' }

export type Open =
  | { form: 'water'; row?: Water } | { form: 'reading'; row?: Reading; book?: string } | { form: 'book'; row?: Book; status?: Book['status'] }
  | { form: 'position'; book: Book } | { form: 'finish'; book: Book } | { form: 'quote'; row?: Quote; book: string }
  | { form: 'training'; row?: Training } | { form: 'study'; row?: Study } | { form: 'note'; row?: Note } | { form: 'habit'; row?: Habit } | { form: 'done'; row?: HabitDone; habit?: string }
  | { form: 'confirm'; title: string; body: string; action: string; run: () => Promise<unknown> }

const Ctx = createContext<(o: Open) => void>(() => {})
export const useForms = () => useContext(Ctx)
/** Opens the right form for a line of the day's record. */
export function useEditEntry(go: (route: string) => void) {
  const open = useForms(), { data } = useStore()
  return (e: Entry) => {
    const find = <T extends { id: string }>(a: T[]) => a.find(x => x.id === e.id)
    if (e.kind === 'water') open({ form: 'water', row: find(data.water_records) })
    else if (e.kind === 'reading') open({ form: 'reading', row: find(data.reading_sessions) })
    else if (e.kind === 'training') open({ form: 'training', row: find(data.training_sessions) })
    else if (e.kind === 'study') open({ form: 'study', row: find(data.study_sessions) })
    else if (e.kind === 'habits') open({ form: 'done', row: find(data.habit_completions) })
    else go('journal')
  }
}

export function FormsProvider({ children }: { children: ReactNode }) {
  const [cur, setCur] = useState<{ o: Open; key: number } | null>(null)
  const open = useMemo(() => (o: Open) => setCur({ o, key: Date.now() }), [])
  const close = () => setCur(null)
  return <Ctx.Provider value={open}>{children}<AnimatePresence>{cur && <Panel key={cur.key} o={cur.o} close={close} />}</AnimatePresence></Ctx.Provider>
}

function Panel({ o, close }: { o: Open; close: () => void }) {
  switch (o.form) {
    case 'water': return <WaterForm row={o.row} close={close} />
    case 'reading': return <ReadingForm row={o.row} book={o.book} close={close} />
    case 'book': return <BookForm row={o.row} status={o.status} close={close} />
    case 'position': return <PositionForm book={o.book} close={close} />
    case 'finish': return <FinishForm book={o.book} close={close} />
    case 'quote': return <QuoteForm row={o.row} book={o.book} close={close} />
    case 'training': return <TrainingForm row={o.row} close={close} />
    case 'study': return <StudyForm row={o.row} close={close} />
    case 'note': return <NoteForm row={o.row} close={close} />
    case 'habit': return <HabitForm row={o.row} close={close} />
    case 'done': return <DoneForm row={o.row} habit={o.habit} close={close} />
    case 'confirm': return (
      <Sheet title={o.title} onClose={close}>
        <Form submit={o.action} onSave={async () => { await o.run(); close() }} extra={<button type="button" className="btn quiet" onClick={close}>Cancelar</button>}><p>{o.body}</p></Form>
      </Sheet>)
  }
}

type P<T> = { row?: T; close: () => void }
/** A new session is assumed to end now, so its start follows the duration until the time is set by hand. */
function useStart(isNew: boolean, day: string, today: string, setAt: (s: string) => void) {
  const touched = useRef(!isNew)
  return {
    byHand: (s: string) => { touched.current = true; setAt(s) },
    from: (min: number | null) => {
      if (touched.current || day !== today) return
      const t = Math.max(0, minutesOf(nowClock()) - (min ?? 0))
      setAt(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`)
    },
  }
}
const FAILED = 'Não foi possível salvar. Verifique sua conexão e tente novamente.'

function useDraft<T>(init: () => T) {
  const [d, setD] = useState<T>(init)
  return [d, <K extends keyof T>(k: K) => (v: T[K]) => setD(x => ({ ...x, [k]: v })), setD] as const
}
function When({ day, at, setDay, setAt, label = 'Hora' }: { day: string; at: string; setDay: (s: string) => void; setAt: (s: string) => void; label?: string }) {
  const { today } = useStore()
  return (
    <div className="pair">
      <Field label="Data"><input className="mono" type="date" required max={today} value={day} onChange={e => setDay(e.target.value)} /></Field>
      <Field label={label}><input className="mono" type="time" required value={at} onChange={e => setAt(e.target.value)} /></Field>
    </div>
  )
}
const Notes = ({ label = 'Observações', value, onChange, rows = 4, placeholder }: { label?: string; value: string; onChange: (s: string) => void; rows?: number; placeholder?: string }) =>
  <Field label={label}><textarea rows={rows} maxLength={5000} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} /></Field>

function WaterForm({ row, close }: P<Water>) {
  const { put, today } = useStore()
  const [d, set] = useDraft(() => ({ ml: row?.ml ?? null as number | null, day: row?.day ?? today, at: row?.at ?? nowClock() }))
  return (
    <Sheet title={row ? 'Editar água' : 'Adicionar água'} onClose={close}>
      <Form onSave={async () => { if (!d.ml) return 'Informe a quantidade em mililitros.'; if (!await put('water_records', { id: row?.id ?? uid(), ...d, ml: d.ml })) return FAILED; close() }}>
        <Field label="Quantidade em ml"><Num value={d.ml} onChange={set('ml')} min={1} max={10000} required autoFocus placeholder="330" /></Field>
        <When day={d.day} at={d.at} setDay={set('day')} setAt={set('at')} />
      </Form>
    </Sheet>
  )
}

function ReadingForm({ row, book, close }: P<Reading> & { book?: string }) {
  const { put, data, today, say } = useStore()
  const open = useForms()
  const books = data.books.filter(b => b.status === 'reading' || b.id === row?.book_id || b.id === book)
  const [d, set] = useDraft(() => ({ book_id: row?.book_id ?? book ?? books[0]?.id ?? '', pages: row?.pages ?? null as number | null, minutes: row?.minutes ?? null, day: row?.day ?? today, at: row?.at ?? nowClock(), notes: row?.notes ?? '' }))
  const b = data.books.find(x => x.id === d.book_id)
  const left = b ? b.total_pages - currentPage(data, b) + (row?.book_id === b.id ? row.pages : 0) : 0
  if (!books.length) return <Sheet title="Adicionar leitura" onClose={close}><div className="fields"><p>Primeiro, cadastre o livro que você está lendo. Depois, cada sessão avança a sua posição nele.</p><button className="btn" onClick={() => open({ form: 'book' })}>Cadastrar livro</button></div></Sheet>
  return (
    <Sheet title={row ? 'Editar leitura' : 'Adicionar leitura'} onClose={close}>
      <Form onSave={async () => {
        if (!d.pages || !b) return 'Informe quantas páginas você leu.'
        if (d.pages > left) return left > 0 ? `${left === 1 ? 'Falta' : 'Faltam'} só ${plural(left, 'página')} para terminar este livro.` : 'Você já está na última página deste livro.'
        if (!await put('reading_sessions', { id: row?.id ?? uid(), ...d, pages: d.pages })) return FAILED
        close()
        if (d.pages === left && b.status === 'reading') { say(`Você chegou à última página de ${b.title}`); open({ form: 'finish', book: b }) }
      }}>
        <Field label="Livro"><select value={d.book_id} onChange={e => set('book_id')(e.target.value)}>{books.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></Field>
        <div className="pair">
          <Field label="Páginas lidas" hint={b ? `${left === 1 ? 'Falta' : 'Faltam'} ${plural(Math.max(0, left), 'página')}` : ''}><Num value={d.pages} onChange={set('pages')} min={1} max={5000} required autoFocus /></Field>
          <Field label="Minutos" hint="Opcional"><Num value={d.minutes} onChange={set('minutes')} min={1} max={1440} /></Field>
        </div>
        <When day={d.day} at={d.at} setDay={set('day')} setAt={set('at')} />
        <Notes label="Observações sobre a sessão" value={d.notes} onChange={set('notes')} />
      </Form>
    </Sheet>
  )
}

function BookForm({ row, status, close }: P<Book> & { status?: Book['status'] }) {
  const { put, data, today } = useStore()
  const [d, set, setD] = useDraft(() => ({
    title: row?.title ?? '', author: row?.author ?? '', total_pages: row?.total_pages ?? null as number | null, page: row ? currentPage(data, row) : 0 as number | null,
    status: row?.status ?? status ?? 'reading', cover: row?.cover ?? null, tone: row?.tone ?? data.books.length % 6, started_on: row ? row.started_on ?? '' : status === 'completed' ? '' : today,
    finish_by: row?.finish_by ?? '', completed_on: row?.completed_on ?? today, rating: row?.rating ?? null, review: row?.review ?? '',
  }))
  const [msg, setMsg] = useState('')
  const preview: Book = { id: 'x', ...d, title: d.title || 'Título', total_pages: d.total_pages ?? 1, start_page: 0 }
  const done = d.status === 'completed'
  return (
    <Sheet title={row ? 'Editar livro' : 'Cadastrar livro'} onClose={close}>
      <Form onSave={async () => {
        const title = d.title.trim(), total = d.total_pages
        if (!title) return 'Informe o título do livro.'
        if (!total) return 'Informe o total de páginas.'
        const page = d.page ?? 0
        if (!done && page > total) return `A página atual não pode passar da página ${total}.`
        if (d.finish_by && d.started_on && d.finish_by < d.started_on) return 'A data da meta é anterior à data de início.'
        if (done && d.started_on && d.completed_on < d.started_on) return 'A data de conclusão é anterior à data de início.'
        const read = row ? data.reading_sessions.filter(r => r.book_id === row.id).reduce((s, r) => s + r.pages, 0) : 0
        const ok = await put('books', {
          id: row?.id ?? uid(), title, author: d.author.trim(), total_pages: total, start_page: (done ? total : page) - read, status: d.status, cover: d.cover, tone: d.tone,
          started_on: d.started_on || null, finish_by: d.finish_by || null, completed_on: done ? d.completed_on : null, rating: done ? d.rating : row?.rating ?? null, review: d.review.trim(),
        })
        if (!ok) return FAILED
        close()
      }}>
        <div className="cover-pick">
          <Cover book={preview} />
          <div>
            <span className="label">Capa</span>
            <div className="swatches">{TONES.map(([bg], i) => <button key={bg} type="button" aria-label={`Cor da capa ${i + 1}`} aria-pressed={!d.cover && d.tone === i} style={{ background: bg }} onClick={() => setD(x => ({ ...x, cover: null, tone: i }))} />)}</div>
            <label className="btn quiet small">Usar uma foto<input className="sr" type="file" accept="image/*" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { set('cover')(await readCover(f)); setMsg('') } catch (x) { setMsg((x as Error).message) } }} /></label>
            {msg && <p className="form-error" role="alert">{msg}</p>}
          </div>
        </div>
        <Field label="Título"><input required maxLength={300} value={d.title} onChange={e => set('title')(e.target.value)} autoFocus={!row} /></Field>
        <Field label="Autor"><input maxLength={200} value={d.author} onChange={e => set('author')(e.target.value)} /></Field>
        <Field label="Situação" group><Chips options={['Lendo', 'Pausado', 'Concluído']} value={[{ reading: 'Lendo', paused: 'Pausado', completed: 'Concluído' }[d.status]]} onChange={([v]) => set('status')(v === 'Pausado' ? 'paused' : v === 'Concluído' ? 'completed' : 'reading')} /></Field>
        <div className="pair">
          <Field label="Total de páginas"><Num value={d.total_pages} onChange={set('total_pages')} min={1} max={20000} required /></Field>
          {!done && <Field label="Página atual" hint="Corrige sua posição. Não conta como páginas lidas hoje."><Num value={d.page} onChange={set('page')} min={0} max={d.total_pages ?? 20000} /></Field>}
        </div>
        <div className="pair">
          <Field label="Início"><input className="mono" type="date" max={today} value={d.started_on} onChange={e => set('started_on')(e.target.value)} /></Field>
          {done ? <Field label="Conclusão"><input className="mono" type="date" required max={today} value={d.completed_on} onChange={e => set('completed_on')(e.target.value)} /></Field>
            : <Field label="Meta: terminar até" hint="Opcional"><input className="mono" type="date" value={d.finish_by} onChange={e => set('finish_by')(e.target.value)} /></Field>}
        </div>
        {done && <><Field label="Avaliação" group><Stars value={d.rating} onChange={set('rating')} /></Field><Notes label="Resenha" value={d.review} onChange={set('review')} /></>}
      </Form>
    </Sheet>
  )
}

function PositionForm({ book, close }: { book: Book; close: () => void }) {
  const { put, data, today } = useStore()
  const open = useForms()
  const at = currentPage(data, book)
  const [page, setPage] = useState<number | null>(at)
  const [min, setMin] = useState<number | null>(null)
  const delta = (page ?? 0) - at
  return (
    <Sheet title="Atualizar página atual" onClose={close}>
      <Form onSave={async () => {
        if (page === null || page > book.total_pages) return `Informe uma página entre 0 e ${book.total_pages}.`
        if (delta > 0) { if (!await put('reading_sessions', { id: uid(), book_id: book.id, day: today, at: nowClock(), pages: delta, minutes: min, notes: '' })) return FAILED }
        else if (delta < 0 && !await put('books', { ...book, start_page: book.start_page + delta })) return FAILED
        close()
        if (delta > 0 && page === book.total_pages) open({ form: 'finish', book })
      }}>
        <p className="serif-lead">{book.title}</p>
        <div className="pair">
          <Field label={`Página, de ${book.total_pages}`}><Num value={page} onChange={setPage} min={0} max={book.total_pages} required autoFocus /></Field>
          <Field label="Minutos" hint="Opcional"><Num value={min} onChange={setMin} min={1} max={1440} /></Field>
        </div>
        <p className="quiet" aria-live="polite">{delta > 0 ? `Registra ${plural(delta, 'página')} como ${delta === 1 ? 'lida' : 'lidas'} hoje.` : delta < 0 ? 'Volta a sua posição. As sessões já registradas não mudam.' : `Você está na página ${at}.`}</p>
      </Form>
    </Sheet>
  )
}

function FinishForm({ book, close }: { book: Book; close: () => void }) {
  const { put, data, today, say } = useStore()
  const left = book.total_pages - currentPage(data, book)
  const [d, set] = useDraft(() => ({ on: today, rating: book.rating, review: book.review, log: true }))
  return (
    <Sheet title="Concluir livro" onClose={close}>
      <Form submit="Mover para a biblioteca" onSave={async () => {
        if (left > 0 && d.log && !await put('reading_sessions', { id: uid(), book_id: book.id, day: d.on, at: d.on === today ? nowClock() : '20:00', pages: left, minutes: null, notes: '' })) return FAILED
        if (!await put('books', { ...book, status: 'completed', start_page: book.start_page + (d.log ? 0 : left), completed_on: d.on, rating: d.rating, review: d.review.trim() })) return FAILED
        close(); say(`${book.title} está na sua biblioteca`)
      }}>
        <div className="finish"><Cover book={book} /><p className="serif-lead">{book.title}</p></div>
        {left > 0 && <label className="check"><input type="checkbox" checked={d.log} onChange={e => set('log')(e.target.checked)} /><span>{left === 1 ? 'Registrar a última página como lida' : `Registrar as últimas ${left} páginas como lidas`} nesta data</span></label>}
        <Field label="Conclusão"><input className="mono" type="date" required max={today} value={d.on} onChange={e => set('on')(e.target.value)} /></Field>
        <Field label="Avaliação" group><Stars value={d.rating} onChange={set('rating')} /></Field>
        <Notes label="Resenha" value={d.review} onChange={set('review')} placeholder="O que você vai lembrar deste livro?" />
      </Form>
    </Sheet>
  )
}

function QuoteForm({ row, book, close }: P<Quote> & { book: string }) {
  const { put } = useStore()
  const [d, set] = useDraft(() => ({ text: row?.text ?? '', page: row?.page ?? null as number | null }))
  return (
    <Sheet title={row ? 'Editar citação' : 'Adicionar citação'} onClose={close}>
      <Form onSave={async () => { if (!d.text.trim()) return 'Escreva a citação.'; if (!await put('book_quotes', { id: row?.id ?? uid(), book_id: book, text: d.text.trim(), page: d.page })) return FAILED; close() }}>
        <Notes label="Citação" value={d.text} onChange={set('text')} rows={5} />
        <Field label="Página" hint="Opcional"><Num value={d.page} onChange={set('page')} min={0} max={20000} /></Field>
      </Form>
    </Sheet>
  )
}

const RATINGS: [Performance, string, string][] = [
  ['exceptional', 'Excepcional', 'Acima do que você esperava'], ['on_track', 'Dentro do esperado', 'Um treino satisfatório'], ['below', 'Abaixo do esperado', 'Menos do que você esperava'],
]
export const Meter = ({ p }: { p: Performance }) => <span className="meter" data-p={p} aria-hidden="true"><i /><i /><i /></span>

function TrainingForm({ row, close }: P<Training>) {
  const { put, dropForever, data, today } = useStore()
  const before = useMemo(() => data.training_exercises.filter(e => e.session_id === row?.id).sort((a, b) => a.position - b.position), []) // eslint-disable-line
  const [d, set] = useDraft(() => ({ day: row?.day ?? today, at: row?.at ?? nowClock(), type: row?.type ?? '', muscle_groups: row?.muscle_groups ?? [], minutes: row?.minutes ?? null as number | null, intensity: row?.intensity ?? null, notes: row?.notes ?? '', performance: row?.performance ?? null as Performance | null, performance_note: row?.performance_note ?? '' }))
  const [ex, setEx] = useState<Omit<Exercise, 'session_id' | 'position'>[]>(before)
  const patch = (id: string, v: Partial<Exercise>) => setEx(l => l.map(e => e.id === id ? { ...e, ...v } : e))
  const start = useStart(!row, d.day, today, set('at'))
  const known = [...new Set(data.training_exercises.map(e => e.name))]
  return (
    <Sheet title={row ? 'Editar treino' : 'Registrar treino'} onClose={close}>
      <Form onSave={async () => {
        if (!d.type) return 'Escolha o tipo de treino.'
        if (!d.minutes) return 'Informe quanto tempo você treinou.'
        if (!d.performance) return 'Avalie como foi o treino.'
        const id = row?.id ?? uid(), keep = ex.filter(e => e.name.trim())
        if (!await put('training_sessions', { id, ...d, minutes: d.minutes, performance: d.performance, notes: d.notes.trim(), performance_note: d.performance_note.trim() })) return FAILED
        const ids = new Set(keep.map(e => e.id))
        if (!await dropForever('training_exercises', before.filter(e => !ids.has(e.id)).map(e => e.id)) ||
            !await put('training_exercises', keep.map((e, position) => ({ ...e, name: e.name.trim(), session_id: id, position })))) { close(); return }
        close()
      }}>
        <Field label="Tipo de treino" group><Chips options={[...TRAINING_TYPES, ...data.training_sessions.map(t => t.type)]} value={d.type ? [d.type] : []} onChange={([v]) => set('type')(v)} addLabel="Novo tipo" /></Field>
        <Field label="Grupos musculares" group><Chips multi options={[...MUSCLES, ...data.training_sessions.flatMap(t => t.muscle_groups)]} value={d.muscle_groups} onChange={set('muscle_groups')} addLabel="Outro" /></Field>
        <Field label="Exercícios" group>
          <div className="exercises">
            {ex.length > 0 && <p aria-hidden="true"><span>Nome</span><span>Séries</span><span>Reps</span><span>kg</span></p>}
            {ex.map(e => (
              <div key={e.id}>
                <input list="known-exercises" aria-label="Nome do exercício" maxLength={120} value={e.name} onChange={x => patch(e.id, { name: x.target.value })} autoFocus={!e.name} />
                <Num label="Séries" value={e.sets} onChange={v => patch(e.id, { sets: v })} min={1} max={100} />
                <Num label="Repetições" value={e.reps} onChange={v => patch(e.id, { reps: v })} min={1} max={1000} />
                <Num label="Carga em kg" value={e.weight_kg} onChange={v => patch(e.id, { weight_kg: v })} min={0} max={2000} step={0.25} />
                <button type="button" className="icon-btn" aria-label={`Remover ${e.name || 'exercício'}`} onClick={() => setEx(l => l.filter(x => x.id !== e.id))}><Icon name="close" size={15} /></button>
              </div>
            ))}
            <datalist id="known-exercises">{known.map(k => <option key={k} value={k} />)}</datalist>
            <button type="button" className="btn quiet small" onClick={() => setEx(l => [...l, { id: uid(), name: '', sets: null, reps: null, weight_kg: null }])}>Adicionar exercício</button>
          </div>
        </Field>
        <Field label="Minutos"><Num value={d.minutes} onChange={m => { set('minutes')(m); start.from(m) }} min={1} max={1440} required /></Field>
        <When label="Início" day={d.day} at={d.at} setDay={set('day')} setAt={start.byHand} />
        <Field label="Intensidade (opcional)" group><Scale label="Intensidade" value={d.intensity} onChange={set('intensity')} low="Leve" high="Máxima" /></Field>
        <Field label="Como foi o treino?" group>
          <div className="ratings">{RATINGS.map(([k, l, s]) => <button type="button" key={k} aria-pressed={d.performance === k} onClick={() => set('performance')(k)}><Meter p={k} /><span><b>{l}</b>{s}</span></button>)}</div>
        </Field>
        <Notes label="Por quê?" value={d.performance_note} onChange={set('performance_note')} rows={2} placeholder="Aumentei as cargas e mantive uma boa execução." />
        <Notes label="Observações" value={d.notes} onChange={set('notes')} rows={3} />
      </Form>
    </Sheet>
  )
}

function StudyForm({ row, close }: P<Study>) {
  const { put, data, today } = useStore()
  const [d, set] = useDraft(() => ({ subject: row?.subject ?? '', topic: row?.topic ?? '', day: row?.day ?? today, at: row?.at ?? nowClock(), minutes: row?.minutes ?? null as number | null, method: row?.method ?? '', notes: row?.notes ?? '', productivity: row?.productivity ?? null }))
  const start = useStart(!row, d.day, today, set('at'))
  return (
    <Sheet title={row ? 'Editar sessão de estudo' : 'Registrar sessão de estudo'} onClose={close}>
      <Form onSave={async () => {
        if (!d.subject) return 'Escolha um assunto.'
        if (!d.minutes) return 'Informe quanto tempo você estudou.'
        if (!await put('study_sessions', { id: row?.id ?? uid(), ...d, minutes: d.minutes, topic: d.topic.trim(), notes: d.notes.trim() })) return FAILED
        close()
      }}>
        <Field label="Assunto" group><Chips options={[...SUBJECTS, ...data.study_sessions.map(s => s.subject)]} value={d.subject ? [d.subject] : []} onChange={([v]) => set('subject')(v)} addLabel="Novo assunto" /></Field>
        <Field label="Tópico"><input maxLength={200} value={d.topic} onChange={e => set('topic')(e.target.value)} placeholder="Closures em JavaScript" /></Field>
        <Field label="Minutos"><Num value={d.minutes} onChange={m => { set('minutes')(m); start.from(m) }} min={1} max={1440} required /></Field>
        <When label="Início" day={d.day} at={d.at} setDay={set('day')} setAt={start.byHand} />
        <Field label="Método" group><Chips options={[...METHODS, ...data.study_sessions.map(s => s.method).filter(Boolean)]} value={d.method ? [d.method] : []} onChange={([v]) => set('method')(v === d.method ? '' : v)} addLabel="Outro" /></Field>
        <Field label="Produtividade" group><Scale label="Produtividade" value={d.productivity} onChange={set('productivity')} low="Dispersão" high="Foco total" /></Field>
        <Notes value={d.notes} onChange={set('notes')} />
      </Form>
    </Sheet>
  )
}

function NoteForm({ row, close }: P<Note>) {
  const { put, data, today } = useStore()
  const [d, set] = useDraft(() => ({ kind: row?.kind ?? 'concept' as NoteKind, title: row?.title ?? '', body: row?.body ?? '', subject: row?.subject ?? '' }))
  const kinds = Object.entries(NOTE_KINDS) as [NoteKind, string][]
  return (
    <Sheet title={row ? 'Editar ficha' : 'Nova ficha'} onClose={close}>
      <Form onSave={async () => { if (!d.title.trim()) return 'Dê um título à ficha.'; if (!await put('knowledge_notes', { id: row?.id ?? uid(), day: row?.day ?? today, resolved: row?.resolved ?? false, ...d, title: d.title.trim(), body: d.body.trim(), subject: d.subject.trim() })) return FAILED; close() }}>
        <Field label="Categoria" group><Chips options={kinds.map(k => k[1])} value={[NOTE_KINDS[d.kind]]} onChange={([v]) => set('kind')(kinds.find(k => k[1] === v)![0])} /></Field>
        <Field label="Título"><input required maxLength={200} value={d.title} onChange={e => set('title')(e.target.value)} autoFocus /></Field>
        <Notes label="Com as suas palavras" value={d.body} onChange={set('body')} rows={7} />
        <Field label="Assunto" hint="Opcional"><input list="subjects" maxLength={60} value={d.subject} onChange={e => set('subject')(e.target.value)} /></Field>
        <datalist id="subjects">{[...new Set([...SUBJECTS, ...data.study_sessions.map(s => s.subject)])].map(s => <option key={s} value={s} />)}</datalist>
      </Form>
    </Sheet>
  )
}

const HABIT_IDEAS = ['Acordar cedo', 'Evitar excesso de redes sociais', 'Fazer exercícios', 'Ler', 'Estudar', 'Beber água', 'Dormir em horário regular']
function HabitForm({ row, close }: P<Habit>) {
  const { put, data, today } = useStore()
  const [d, set] = useDraft(() => ({ name: row?.name ?? '', frequency: row?.frequency ?? 'daily' as Habit['frequency'], times_per_week: row?.times_per_week ?? 3 as number | null, started_on: row?.started_on ?? today }))
  const ideas = HABIT_IDEAS.filter(i => !data.habits.some(h => h.name === i))
  return (
    <Sheet title={row ? 'Editar hábito' : 'Novo hábito'} onClose={close}>
      <Form onSave={async () => {
        if (!d.name.trim()) return 'Dê um nome ao hábito.'
        const n = d.frequency === 'daily' ? 7 : d.times_per_week ?? 0
        if (n < 1 || n > 7) return 'Escolha entre 1 e 7 vezes por semana.'
        if (!await put('habits', { id: row?.id ?? uid(), name: d.name.trim(), frequency: d.frequency, times_per_week: n, started_on: d.started_on, archived_on: row?.archived_on ?? null })) return FAILED
        close()
      }}>
        <Field label="Hábito"><input required maxLength={100} value={d.name} onChange={e => set('name')(e.target.value)} autoFocus /></Field>
        {!row && ideas.length > 0 && <Field label="Ou comece com uma destas ideias" group><Chips options={ideas} value={ideas.includes(d.name) ? [d.name] : []} onChange={([v]) => set('name')(v)} /></Field>}
        <Field label="Frequência" group><Chips options={['Todos os dias', 'Alguns dias por semana']} value={[d.frequency === 'daily' ? 'Todos os dias' : 'Alguns dias por semana']} onChange={([v]) => set('frequency')(v === 'Todos os dias' ? 'daily' : 'weekly')} /></Field>
        {d.frequency === 'weekly' && <Field label="Vezes por semana"><Num value={d.times_per_week} onChange={set('times_per_week')} min={1} max={7} required /></Field>}
        <Field label="Contar a partir de"><input className="mono" type="date" required max={today} value={d.started_on} onChange={e => set('started_on')(e.target.value)} /></Field>
      </Form>
    </Sheet>
  )
}

function DoneForm({ row, habit, close }: P<HabitDone> & { habit?: string }) {
  const { put, data, today } = useStore()
  const [d, set] = useDraft(() => ({ habit_id: row?.habit_id ?? habit ?? '', day: row?.day ?? today, at: row?.at ?? nowClock() }))
  const h = data.habits.find(x => x.id === d.habit_id)
  return (
    <Sheet title={row ? 'Editar registro do hábito' : 'Marcar outro dia'} onClose={close}>
      <Form onSave={async () => {
        if (data.habit_completions.some(c => c.habit_id === d.habit_id && c.day === d.day && c.id !== row?.id)) return `O dia ${fmtMedium(d.day)} já está marcado.`
        if (h && d.day < h.started_on) return `Este hábito conta a partir de ${fmtMedium(h.started_on)}. Edite o hábito para começar antes.`
        if (!await put('habit_completions', { id: row?.id ?? uid(), ...d })) return FAILED
        close()
      }}>
        <p className="serif-lead">{h?.name}</p>
        <When day={d.day} at={d.at} setDay={set('day')} setAt={set('at')} />
      </Form>
    </Sheet>
  )
}
