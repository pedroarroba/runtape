export type Day = string // YYYY-MM-DD, the user's local date
export type Clock = string // HH:MM, the user's local time

interface Row { id: string }
export interface Goal extends Row {
  effective_from: Day; water_ml: number; reading_pages: number; study_minutes: number
  training_minutes: number; training_days: number[]; habits_percent: number
}
export interface Water extends Row { day: Day; at: Clock; ml: number }
export type BookStatus = 'reading' | 'completed' | 'paused'
export interface Book extends Row {
  title: string; author: string; total_pages: number; start_page: number; status: BookStatus
  cover: string | null; tone: number; started_on: Day | null; finish_by: Day | null
  completed_on: Day | null; rating: number | null; review: string
}
export interface Quote extends Row { book_id: string; text: string; page: number | null }
export interface Reading extends Row { book_id: string; day: Day; at: Clock; pages: number; minutes: number | null; notes: string }
export type Performance = 'exceptional' | 'on_track' | 'below'
export interface Training extends Row {
  day: Day; at: Clock; type: string; muscle_groups: string[]; minutes: number; intensity: number | null
  notes: string; performance: Performance; performance_note: string
}
export interface Exercise extends Row {
  session_id: string; position: number; name: string; sets: number | null; reps: number | null; weight_kg: number | null
}
export interface Study extends Row {
  day: Day; at: Clock; subject: string; topic: string; minutes: number; method: string; notes: string; productivity: number | null
}
export type NoteKind = 'concept' | 'idea' | 'lesson' | 'question' | 'research'
export interface Note extends Row { day: Day; kind: NoteKind; title: string; body: string; subject: string; resolved: boolean }
export interface Habit extends Row { name: string; frequency: 'daily' | 'weekly'; times_per_week: number; started_on: Day; archived_on: Day | null }
export interface HabitDone extends Row { habit_id: string; day: Day; at: Clock }
export interface Journal extends Row {
  day: Day; at: Clock; mood: number | null; how: string; accomplished: string; better: string
  learned: string; grateful: string; notes: string
}

export interface Tables {
  daily_goals: Goal
  water_records: Water
  books: Book
  book_quotes: Quote
  reading_sessions: Reading
  training_sessions: Training
  training_exercises: Exercise
  study_sessions: Study
  knowledge_notes: Note
  habits: Habit
  habit_completions: HabitDone
  journal_entries: Journal
}
export type TableName = keyof Tables
export type Data = { [K in TableName]: Tables[K][] }
// Parents come before children, so inserting in this order satisfies foreign keys.
export const TABLES: TableName[] = [
  'daily_goals', 'water_records', 'books', 'book_quotes', 'reading_sessions', 'training_sessions',
  'training_exercises', 'study_sessions', 'knowledge_notes', 'habits', 'habit_completions', 'journal_entries',
]
export const emptyData = (): Data => Object.fromEntries(TABLES.map(t => [t, []])) as unknown as Data

export type ReminderKind = 'water' | 'reading' | 'study' | 'training'
export interface Reminder { on: boolean; at: Clock; every?: number; until?: Clock }
export type Reminders = Record<ReminderKind, Reminder>
export interface Profile { name: string; reminders: Partial<Reminders> }
export const DEFAULT_REMINDERS: Reminders = {
  water: { on: false, at: '09:00', every: 2, until: '21:00' },
  reading: { on: false, at: '21:00' },
  study: { on: false, at: '14:00' },
  training: { on: false, at: '18:00' },
}
export const DEFAULT_GOAL: Omit<Goal, 'id' | 'effective_from'> = {
  water_ml: 2500, reading_pages: 20, study_minutes: 60, training_minutes: 45, training_days: [1, 2, 3, 4, 5], habits_percent: 100,
}
