import { fmtLitres, fmtMin, plural } from './dates'
import type { Clock, Data, Day, TableName } from './types'

export type Kind = 'water' | 'reading' | 'training' | 'study' | 'habits' | 'journal'
export interface Entry { id: string; table: TableName; kind: Kind; at: Clock; text: string; detail: string; minutes: number }
export const PERF = { exceptional: 'Excepcional', on_track: 'Dentro do esperado', below: 'Abaixo do esperado' } as const

/** Everything recorded on a day, in the order it happened. */
export function entriesOn(data: Data, day: Day): Entry[] {
  const books = new Map(data.books.map(b => [b.id, b.title])), habits = new Map(data.habits.map(h => [h.id, h.name]))
  const on = <T extends { day: Day }>(a: T[]) => a.filter(x => x.day === day)
  const out: Entry[] = [
    ...on(data.water_records).map(x => ({ id: x.id, table: 'water_records' as const, kind: 'water' as const, at: x.at, text: `Bebeu ${x.ml < 1000 ? `${x.ml} ml` : fmtLitres(x.ml)} de água`, detail: '', minutes: 0 })),
    ...on(data.reading_sessions).map(x => ({ id: x.id, table: 'reading_sessions' as const, kind: 'reading' as const, at: x.at, text: `Leu ${plural(x.pages, 'página')}`, detail: books.get(x.book_id) ?? '', minutes: x.minutes ?? 0 })),
    ...on(data.training_sessions).map(x => ({ id: x.id, table: 'training_sessions' as const, kind: 'training' as const, at: x.at, text: `Treino: ${x.type.toLowerCase()}, ${fmtMin(x.minutes)}`, detail: PERF[x.performance], minutes: x.minutes })),
    ...on(data.study_sessions).map(x => ({ id: x.id, table: 'study_sessions' as const, kind: 'study' as const, at: x.at, text: `Estudo: ${x.topic || x.subject}, ${fmtMin(x.minutes)}`, detail: x.topic ? x.subject : '', minutes: x.minutes })),
    ...on(data.habit_completions).map(x => ({ id: x.id, table: 'habit_completions' as const, kind: 'habits' as const, at: x.at, text: habits.get(x.habit_id) ?? 'Hábito', detail: 'Hábito cumprido', minutes: 0 })),
    ...on(data.journal_entries).map(x => ({ id: x.id, table: 'journal_entries' as const, kind: 'journal' as const, at: x.at, text: 'Escreveu no diário', detail: '', minutes: 0 })),
  ]
  return out.sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0)
}
