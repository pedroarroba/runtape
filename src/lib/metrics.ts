import { addDays, diffDays, fmtLitres, fmtMin, fmtWeekdayLong, monthEnd, monthStart, num, plural, range, weekday, weekStart, addMonths } from './dates'
import { DEFAULT_GOAL, type Book, type Clock, type Data, type Day, type Goal, type Habit, type Performance } from './types'

// Every number shown in the app is computed here from the user's records. Nothing is estimated.

export const sum = <T,>(a: T[], f: (x: T) => number): number => a.reduce((s, x) => s + f(x), 0)
const within = <T extends { day: Day }>(a: T[], from: Day, to: Day): T[] => a.filter(x => x.day >= from && x.day <= to)
export const byDay = <T extends { day: Day }>(a: T[], f: (x: T) => number): Map<Day, number> => {
  const m = new Map<Day, number>()
  for (const x of a) m.set(x.day, (m.get(x.day) ?? 0) + f(x))
  return m
}
export const tally = <T,>(a: T[], keys: (x: T) => string[], f: (x: T) => number): [string, number][] => {
  const m = new Map<string, number>()
  for (const x of a) for (const k of keys(x)) m.set(k, (m.get(k) ?? 0) + f(x))
  return [...m].sort((p, q) => q[1] - p[1])
}

export const goalOn = (data: Data, day: Day): Goal => {
  let best: Goal | undefined, first: Goal | undefined
  for (const g of data.daily_goals) {
    if (g.effective_from <= day && (!best || g.effective_from > best.effective_from)) best = g
    if (!first || g.effective_from < first.effective_from) first = g
  }
  return best ?? first ?? { id: '', effective_from: day, ...DEFAULT_GOAL }
}

export const currentPage = (data: Data, b: Book): number =>
  Math.max(0, Math.min(b.total_pages, b.start_page + sum(data.reading_sessions.filter(r => r.book_id === b.id), r => r.pages)))

export const activeHabits = (data: Data, day: Day): Habit[] =>
  data.habits.filter(h => h.started_on <= day && (!h.archived_on || day < h.archived_on))

export type Part = { key: 'water' | 'reading' | 'training' | 'study' | 'habits'; done: number; goal: number; ratio: number }

/** The goals that apply to a day, and how far each one got. Rest days and zero goals do not count. */
export function dayParts(data: Data, day: Day): Part[] {
  const g = goalOn(data, day)
  const on = <T extends { day: Day }>(a: T[]) => a.filter(x => x.day === day)
  const parts: Omit<Part, 'ratio'>[] = [
    { key: 'water', done: sum(on(data.water_records), x => x.ml), goal: g.water_ml },
    { key: 'reading', done: sum(on(data.reading_sessions), x => x.pages), goal: g.reading_pages },
    { key: 'training', done: sum(on(data.training_sessions), x => x.minutes), goal: g.training_days.includes(weekday(day)) ? g.training_minutes : 0 },
    { key: 'study', done: sum(on(data.study_sessions), x => x.minutes), goal: g.study_minutes },
  ]
  const daily = activeHabits(data, day).filter(h => h.frequency === 'daily')
  if (daily.length && g.habits_percent) {
    const ids = new Set(daily.map(h => h.id))
    parts.push({ key: 'habits', done: on(data.habit_completions).filter(c => ids.has(c.habit_id)).length, goal: Math.max(1, Math.ceil(daily.length * g.habits_percent / 100)) })
  }
  return parts.filter(p => p.goal > 0).map(p => ({ ...p, ratio: Math.min(1, p.done / p.goal) }))
}

export const dayScore = (data: Data, day: Day): number | null => {
  const p = dayParts(data, day)
  return p.length ? sum(p, x => x.ratio) / p.length : null
}

export interface DayProgress { parts: Part[]; met: number; total: number; ratio: number | null; underway: number }
/**
 * Goals finished out of the goals set for a day. A goal counts only when it is whole, and only when it exists:
 * goals the person never set, goals of 0, training on rest days and habits without a daily habit stay out.
 * `underway` also counts the part done of the goals still open.
 */
export function dayProgress(data: Data, day: Day): DayProgress {
  const parts = dayParts(data, day).filter(p => p.key === 'habits' || data.daily_goals.length > 0)
  const met = parts.filter(p => p.done >= p.goal).length, total = parts.length
  return { parts, met, total, ratio: total ? met / total : null, underway: total ? sum(parts, p => p.ratio) / total : 0 }
}
export const isComplete = (data: Data, day: Day): boolean => { const p = dayProgress(data, day); return p.total > 0 && p.met === p.total }

/** The time of the record that finished the last open goal of a day, or null while the day is incomplete. */
export function completedAt(data: Data, day: Day): Clock | null {
  if (!isComplete(data, day)) return null
  const daily = new Set(activeHabits(data, day).filter(h => h.frequency === 'daily').map(h => h.id))
  const on = <T extends { day: Day; at: Clock }>(a: T[], f: (x: T) => number) => a.filter(x => x.day === day).map(x => ({ at: x.at, n: f(x) })).sort((a, b) => a.at < b.at ? -1 : 1)
  const steps = {
    water: on(data.water_records, x => x.ml), reading: on(data.reading_sessions, x => x.pages), training: on(data.training_sessions, x => x.minutes),
    study: on(data.study_sessions, x => x.minutes), habits: on(data.habit_completions, x => daily.has(x.habit_id) ? 1 : 0),
  }
  let last: Clock = '00:00'
  for (const p of dayProgress(data, day).parts) {
    let n = 0
    for (const s of steps[p.key]) { n += s.n; if (n >= p.goal) { if (s.at > last) last = s.at; break } }
  }
  return last
}

export function trackedDays(data: Data): Set<Day> {
  const s = new Set<Day>()
  for (const t of ['water_records', 'reading_sessions', 'training_sessions', 'study_sessions', 'habit_completions', 'journal_entries', 'knowledge_notes'] as const)
    for (const r of data[t]) s.add(r.day)
  return s
}
export const firstDay = (data: Data): Day | null => { let f: Day | null = null; for (const d of trackedDays(data)) if (!f || d < f) f = d; return f }

/** A streak stays alive until the end of today, so an empty today does not break it. */
export function streak(days: Set<Day>, now: Day): { current: number; best: number } {
  let current = 0
  for (let d = days.has(now) ? now : addDays(now, -1); days.has(d); d = addDays(d, -1)) current++
  let best = 0, run = 0, prev: Day | null = null
  for (const d of [...days].filter(d => d <= now).sort()) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d }
  return { current, best }
}

/** Scores between two days, starting no earlier than the first record. */
export function scores(data: Data, from: Day, to: Day): { day: Day; score: number | null }[] {
  const first = firstDay(data)
  return range(from, to).map(day => ({ day, score: first && day >= first ? dayScore(data, day) : null }))
}
export const average = (a: (number | null)[]): number | null => {
  const v = a.filter((x): x is number => x !== null)
  return v.length ? sum(v, x => x) / v.length : null
}

export function habitStats(data: Data, h: Habit, now: Day) {
  const days = new Set(data.habit_completions.filter(c => c.habit_id === h.id).map(c => c.day))
  const end = h.archived_on ? addDays(h.archived_on, -1) : now
  if (h.frequency === 'daily') {
    const s = streak(days, end)
    const from = addDays(end, -29) > h.started_on ? addDays(end, -29) : h.started_on
    const span = Math.max(1, diffDays(end, from) + 1 - (days.has(end) || h.archived_on ? 0 : 1))
    return { days, ...s, unit: 'day', total: days.size, rate: Math.min(1, [...days].filter(d => d >= from && d <= end).length / span) }
  }
  const perWeek = new Map<Day, number>()
  for (const d of days) perWeek.set(weekStart(d), (perWeek.get(weekStart(d)) ?? 0) + 1)
  const met = (w: Day) => (perWeek.get(w) ?? 0) >= h.times_per_week
  let current = 0
  for (let w = met(weekStart(end)) ? weekStart(end) : addDays(weekStart(end), -7); met(w); w = addDays(w, -7)) current++
  let best = 0, run = 0, prev = ''
  for (const w of [...perWeek.keys()].filter(met).sort()) { run = prev && addDays(prev, 7) === w ? run + 1 : 1; best = Math.max(best, run); prev = w }
  const weeks: Day[] = []
  for (let w = weekStart(end); w >= weekStart(h.started_on) && weeks.length < 5; w = addDays(w, -7)) weeks.push(w)
  return { days, current, best, unit: 'week', total: days.size, rate: sum(weeks, w => Math.min(1, (perWeek.get(w) ?? 0) / h.times_per_week)) / Math.max(1, weeks.length) }
}

/** Share of expected habit completions that happened between two days. */
export function habitRate(data: Data, from: Day, to: Day): number | null {
  let due = 0, done = 0
  for (const h of data.habits) {
    const a = h.started_on > from ? h.started_on : from
    const lastDay = h.archived_on ? addDays(h.archived_on, -1) : to
    const b = lastDay < to ? lastDay : to
    if (a > b) continue
    const n = data.habit_completions.filter(c => c.habit_id === h.id && c.day >= a && c.day <= b).length
    const expected = h.frequency === 'daily' ? diffDays(b, a) + 1 : Math.max(1, Math.round((diffDays(b, a) + 1) / 7 * h.times_per_week))
    due += expected; done += Math.min(n, expected)
  }
  return due ? done / due : null
}

export interface Period {
  from: Day; to: Day; days: number
  water: number; waterDays: number; pages: number; books: number; workouts: number; trainingMin: number
  studyMin: number; perf: Record<Performance, number>; habits: number | null; score: number | null; tracked: number
  complete: number
  subjects: [string, number][]; muscles: [string, number][]; bestDay: { day: Day; score: number } | null
}
/** Totals for a period. `to` is capped at today, so a week in progress is judged only on days lived. */
export function period(data: Data, from: Day, end: Day, now: Day): Period {
  const to = end > now ? now : end
  const first = firstDay(data)
  const w = within(data.water_records, from, to), r = within(data.reading_sessions, from, to)
  const t = within(data.training_sessions, from, to), s = within(data.study_sessions, from, to)
  const sc = to < from ? [] : scores(data, from, to)
  const tracked = trackedDays(data)
  let bestDay: Period['bestDay'] = null
  for (const x of sc) if (x.score && (!bestDay || x.score > bestDay.score)) bestDay = { day: x.day, score: x.score }
  const waterByDay = byDay(w, x => x.ml)
  const start = first && first > from ? first : from
  return {
    from, to, days: first && start <= to ? diffDays(to, start) + 1 : 0,
    water: sum(w, x => x.ml),
    waterDays: [...waterByDay].filter(([d, ml]) => { const g = goalOn(data, d).water_ml; return g > 0 && ml >= g }).length,
    pages: sum(r, x => x.pages),
    books: data.books.filter(b => b.status === 'completed' && b.completed_on! >= from && b.completed_on! <= to).length,
    workouts: t.length, trainingMin: sum(t, x => x.minutes), studyMin: sum(s, x => x.minutes),
    perf: { exceptional: t.filter(x => x.performance === 'exceptional').length, on_track: t.filter(x => x.performance === 'on_track').length, below: t.filter(x => x.performance === 'below').length },
    habits: to < from ? null : habitRate(data, from, to), score: average(sc.map(x => x.score)),
    complete: sc.filter(x => x.score !== null && isComplete(data, x.day)).length,
    tracked: [...tracked].filter(d => d >= from && d <= to).length,
    subjects: tally(s, x => [x.subject], x => x.minutes), muscles: tally(t, x => x.muscle_groups, () => 1), bestDay,
  }
}

type AreaKey = 'water' | 'reading' | 'training' | 'study' | 'habits'
export interface Area { key: AreaKey; label: string; ratio: number; prev: number | null; detail: string }
/** How much of each goal was met over a period, compared with the period before. */
export function areas(data: Data, from: Day, end: Day, prevFrom: Day, prevEnd: Day, now: Day): Area[] {
  const measure = (a: Day, e: Day) => {
    const acc: Record<string, { r: number; n: number; done: number; goal: number }> = {}
    const first = firstDay(data)
    const start = first && first > a ? first : a
    if (!first || start > (e > now ? now : e)) return acc
    for (const d of range(start, e > now ? now : e)) for (const p of dayParts(data, d)) {
      const x = acc[p.key] ??= { r: 0, n: 0, done: 0, goal: 0 }
      x.r += p.ratio; x.n++; x.done += p.done; x.goal += p.goal
    }
    return acc
  }
  const cur = measure(from, end), prev = measure(prevFrom, prevEnd)
  const text: Record<AreaKey, (d: number, g: number) => string> = {
    water: (d, g) => `${fmtLitres(d)} no total, meta de ${fmtLitres(g)}`,
    reading: (d, g) => `${plural(d, 'página')} no total, meta de ${num(g)}`,
    training: (d, g) => `${fmtMin(d)} no total, meta de ${fmtMin(g)}`,
    study: (d, g) => `${fmtMin(d)} no total, meta de ${fmtMin(g)}`,
    habits: (d, g) => `${num(d)} no total, meta de ${num(g)}`,
  }
  const label: Record<AreaKey, string> = { water: 'Água', reading: 'Leitura', training: 'Treino', study: 'Estudo', habits: 'Hábitos' }
  return (Object.keys(label) as AreaKey[]).filter(k => cur[k]).map(k => ({
    key: k, label: label[k], ratio: cur[k].r / cur[k].n, prev: prev[k] ? prev[k].r / prev[k].n : null, detail: text[k](cur[k].done, cur[k].goal),
  }))
}

export interface Review { good: string[]; neglected: string[]; focus: string[]; changes: { label: string; now: string; delta: number | null; unit: string }[] }
export function review(data: Data, kind: 'week' | 'month', anchor: Day, now: Day): { cur: Period; prev: Period; areas: Area[]; text: Review } {
  const [from, end] = kind === 'week' ? [weekStart(anchor), addDays(weekStart(anchor), 6)] : [monthStart(anchor), monthEnd(anchor)]
  const [pf, pe] = kind === 'week' ? [addDays(from, -7), addDays(from, -1)] : [addMonths(from, -1), addDays(from, -1)]
  const cur = period(data, from, end, now), prev = period(data, pf, pe, now)
  // An unfinished period is compared with the same number of days of the one before it.
  const elapsed = diffDays(cur.to, from)
  const matched = cur.to < end ? period(data, pf, addDays(pf, elapsed) < pe ? addDays(pf, elapsed) : pe, now) : prev
  const list = areas(data, from, end, pf, matched.to < pf ? pe : matched.to, now)
  const text: Review = { good: [], neglected: [], focus: [], changes: [] }
  if (!cur.tracked) return { cur, prev: matched, areas: list, text }
  const pct = (r: number) => `${Math.round(r * 100)}%`
  for (const a of list) {
    if (a.ratio >= 0.8) text.good.push(`${a.label}: ${pct(a.ratio)} da meta diária, em média.`)
    else if (a.ratio < 0.4) text.neglected.push(a.ratio === 0 ? `${a.label}: nenhum registro ${kind === 'week' ? 'nesta semana' : 'neste mês'}.` : `${a.label}: apenas ${pct(a.ratio)} da meta diária, em média.`)
  }
  if (cur.books) text.good.push(`Você terminou ${plural(cur.books, 'livro')}.`)
  if (cur.perf.exceptional) text.good.push(cur.perf.exceptional === 1 ? '1 treino avaliado como excepcional.' : `${cur.perf.exceptional} treinos avaliados como excepcionais.`)
  if (cur.bestDay && cur.bestDay.score >= 0.6) text.good.push(`${fmtWeekdayLong(cur.bestDay.day)}${kind === 'month' ? `, dia ${Number(cur.bestDay.day.slice(8))},` : ''} foi o dia mais forte, com ${pct(cur.bestDay.score)}.`)
  if (cur.perf.below > cur.perf.exceptional + cur.perf.on_track) text.neglected.push(`${cur.perf.below} de ${plural(cur.workouts, 'treino')} ${cur.perf.below === 1 ? 'ficou' : 'ficaram'} abaixo do esperado.`)
  const sorted = [...list].sort((a, b) => a.ratio - b.ratio)
  for (const a of sorted.filter(a => a.ratio < 0.8).slice(0, 2)) text.focus.push(`${a.label}: ${a === sorted[0] ? 'a área mais distante da meta' : 'em seguida'}, com ${pct(a.ratio)}.`)
  const fell = list.filter(a => a.prev !== null && a.prev - a.ratio > 0.15).sort((a, b) => (b.prev! - b.ratio) - (a.prev! - a.ratio))[0]
  if (fell) text.focus.push(`${fell.label}: queda de ${pct(fell.prev!)} para ${pct(fell.ratio)}.`)
  const has = matched.tracked > 0
  const ch = (label: string, a: number, b: number, now: string, unit: string) => text.changes.push({ label, now, delta: has ? a - b : null, unit })
  ch('Água', cur.water / 1000, matched.water / 1000, fmtLitres(cur.water), 'L')
  ch('Páginas lidas', cur.pages, matched.pages, num(cur.pages), '')
  ch('Treinos', cur.workouts, matched.workouts, num(cur.workouts), '')
  ch('Tempo de treino', cur.trainingMin, matched.trainingMin, fmtMin(cur.trainingMin), 'min')
  ch('Tempo de estudo', cur.studyMin, matched.studyMin, fmtMin(cur.studyMin), 'min')
  if (cur.score !== null) ch('Pontuação diária', cur.score * 100, (matched.score ?? 0) * 100, pct(cur.score), 'pts')
  return { cur, prev: matched, areas: list, text }
}

export interface Milestone { label: string; target: number; value: number; reached: Day | null; unit: string }
/** Milestones with the day each one was crossed, found by replaying the records in order. */
export function milestones(data: Data, now: Day): Milestone[] {
  const out: Milestone[] = []
  const walk = (events: [Day, number][], targets: number[], label: (n: number) => string, unit: string) => {
    const sorted = [...events].sort((a, b) => a[0] < b[0] ? -1 : 1)
    const total = sum(sorted, e => e[1])
    for (const target of targets) {
      let acc = 0, reached: Day | null = null
      for (const [d, v] of sorted) { acc += v; if (acc >= target - 1e-9) { reached = d; break } }
      out.push({ label: label(target), target, value: Math.min(total, target), reached, unit })
      if (!reached) break // show only the next one ahead
    }
  }
  walk(data.books.filter(b => b.status === 'completed').map(b => [b.completed_on!, 1]), [1, 5, 10, 25, 50, 100], n => n === 1 ? 'Primeiro livro concluído' : `${n} livros concluídos`, 'books')
  walk(data.reading_sessions.map(r => [r.day, r.pages]), [500, 1000, 2500, 5000, 10000, 25000], n => `${num(n)} páginas lidas`, 'pages')
  walk(data.study_sessions.map(r => [r.day, r.minutes / 60]), [10, 50, 100, 250, 500, 1000], n => `${num(n)} horas de estudo`, 'hours')
  walk(data.training_sessions.map(r => [r.day, 1]), [10, 25, 50, 100, 250, 500], n => `${n} treinos concluídos`, 'workouts')
  walk(data.water_records.map(r => [r.day, r.ml / 1000]), [50, 100, 250, 500, 1000], n => `${num(n)} litros de água`, 'litres')
  // Consecutive days: the longest run so far decides which are reached.
  const days = [...trackedDays(data)].filter(d => d <= now).sort()
  for (const target of [7, 30, 60, 100, 365]) {
    let run = 0, prev = '', best = 0, reached: Day | null = null
    for (const d of days) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; prev = d; best = Math.max(best, run); if (run >= target) { reached = d; break } }
    out.push({ label: `${target} dias seguidos de registros`, target, value: Math.min(best, target), reached, unit: 'days' })
    if (!reached) break
  }
  return out
}

export interface Best { label: string; value: string; day: Day }
export function personalBests(data: Data): Best[] {
  const out: Best[] = []
  const top = (m: Map<Day, number>, label: string, fmt: (n: number) => string) => {
    let b: [Day, number] | null = null
    for (const e of [...m].sort()) if (!b || e[1] > b[1]) b = e
    if (b) out.push({ label, value: fmt(b[1]), day: b[0] })
  }
  top(byDay(data.water_records, x => x.ml), 'Mais água em um dia', fmtLitres)
  top(byDay(data.reading_sessions, x => x.pages), 'Mais páginas em um dia', n => plural(n, 'página'))
  top(byDay(data.study_sessions, x => x.minutes), 'Dia com mais estudo', fmtMin)
  let long: { day: Day; minutes: number } | null = null
  for (const t of data.training_sessions) if (!long || t.minutes > long.minutes) long = t
  if (long) out.push({ label: 'Treino mais longo', value: fmtMin(long.minutes), day: long.day })
  const sessions = new Map(data.training_sessions.map(t => [t.id, t]))
  let heavy: { w: number; name: string; day: Day } | null = null
  for (const e of data.training_exercises) if (e.weight_kg && sessions.has(e.session_id) && (!heavy || e.weight_kg > heavy.w)) heavy = { w: e.weight_kg, name: e.name, day: sessions.get(e.session_id)!.day }
  if (heavy) out.push({ label: `Maior carga: ${heavy.name}`, value: `${num(heavy.w, 2)} kg`, day: heavy.day })
  return out
}
