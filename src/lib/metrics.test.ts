import { describe, expect, it } from 'vitest'
import { addDays, addMonths, diffDays, monthEnd, weekStart } from './dates'
import { completedAt, currentPage, dayParts, dayProgress, dayScore, habitStats, isComplete, milestones, period, review, streak } from './metrics'
import { DEFAULT_GOAL, emptyData, type Data } from './types'

const MON = '2026-03-02'
const make = (over: Partial<Data> = {}): Data => ({ ...emptyData(), ...over })
const water = (day: string, ml: number) => ({ id: day + ml + Math.random(), day, at: '08:00', ml })
const workout = (day: string, minutes = 45) => ({ id: day + minutes, day, at: '10:00', type: 'Legs', muscle_groups: ['Legs'], minutes, intensity: null, notes: '', performance: 'on_track' as const, performance_note: '' })

describe('dates', () => {
  it('starts weeks on Monday', () => { expect(weekStart('2026-03-08')).toBe(MON); expect(weekStart(MON)).toBe(MON) })
  it('crosses months and leap years', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29'); expect(monthEnd('2026-02-10')).toBe('2026-02-28')
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-01'); expect(diffDays('2026-03-02', '2026-02-27')).toBe(3)
  })
})
describe('daily score', () => {
  it('averages the goals that apply and caps each at 100%', () => {
    const d = make({ water_records: [water(MON, 5000)], training_sessions: [workout(MON)] })
    expect(dayScore(d, MON)).toBeCloseTo(0.5) // water 1, training 1, reading 0, study 0
  })
  it('leaves training out on rest days', () => {
    expect(dayParts(make(), '2026-03-07').map(p => p.key)).toEqual(['water', 'reading', 'study'])
  })
  it('judges each day by the goal in force then', () => {
    const d = make({
      daily_goals: [{ id: 'a', effective_from: '2026-03-01', ...DEFAULT_GOAL, water_ml: 1000 }, { id: 'b', effective_from: '2026-03-05', ...DEFAULT_GOAL, water_ml: 4000 }],
      water_records: [water(MON, 1000), water('2026-03-06', 1000)],
    })
    expect(dayParts(d, MON)[0].ratio).toBe(1); expect(dayParts(d, '2026-03-06')[0].ratio).toBe(0.25)
  })
  it('is empty when every goal is off', () => {
    expect(dayScore(make({ daily_goals: [{ id: 'a', effective_from: MON, water_ml: 0, reading_pages: 0, study_minutes: 0, training_minutes: 0, training_days: [], habits_percent: 0 }] }), MON)).toBeNull()
  })
})
describe('streaks', () => {
  it('survives a today that is still empty, and breaks after a missed day', () => {
    expect(streak(new Set(['2026-03-01', '2026-03-02']), '2026-03-03').current).toBe(2)
    expect(streak(new Set(['2026-03-01', '2026-03-02']), '2026-03-04')).toEqual({ current: 0, best: 2 })
  })
  it('counts weekly habits in weeks', () => {
    const h = { id: 'h', name: 'Run', frequency: 'weekly' as const, times_per_week: 2, started_on: '2026-02-16', archived_on: null }
    const done = ['2026-02-16', '2026-02-18', '2026-02-23', '2026-02-25', '2026-03-02'].map(day => ({ id: day, habit_id: 'h', day, at: '08:00' }))
    expect(habitStats(make({ habits: [h], habit_completions: done }), h, '2026-03-03').current).toBe(2)
  })
})
describe('books', () => {
  it('derives the page from where the book started plus its sessions', () => {
    const b = { id: 'b', title: 'T', author: '', total_pages: 100, start_page: 30, status: 'reading' as const, cover: null, tone: 0, started_on: null, finish_by: null, completed_on: null, rating: null, review: '' }
    const s = (pages: number) => ({ id: String(pages), book_id: 'b', day: MON, at: '08:00', pages, minutes: null, notes: '' })
    expect(currentPage(make({ books: [b], reading_sessions: [s(15), s(20)] }), b)).toBe(65)
    expect(currentPage(make({ books: [b], reading_sessions: [s(90)] }), b)).toBe(100)
  })
})
describe('periods', () => {
  it('compares an unfinished week with the same days of the last one', () => {
    const d = make({ training_sessions: [workout('2026-02-23'), workout('2026-02-27'), workout(MON)] })
    const r = review(d, 'week', MON, '2026-03-03')
    expect(r.cur.workouts).toBe(1); expect(r.prev.workouts).toBe(1)
  })
  it('says nothing when there is nothing recorded', () => {
    const r = review(make(), 'week', MON, MON)
    expect(r.text).toEqual({ good: [], neglected: [], focus: [], changes: [] }); expect(period(make(), MON, MON, MON).score).toBeNull()
  })
  it('does not compare with a period that has no records', () => {
    expect(review(make({ water_records: [water(MON, 500)] }), 'week', MON, MON).text.changes.every(c => c.delta === null)).toBe(true)
  })
})
describe('milestones', () => {
  it('dates a milestone to the day it was crossed and shows only the next one ahead', () => {
    const d = make({ training_sessions: Array.from({ length: 12 }, (_, i) => workout(addDays(MON, i * 2), 40 + i)) })
    const m = milestones(d, '2026-06-01').filter(x => x.unit === 'workouts')
    expect(m.map(x => [x.target, x.reached])).toEqual([[10, addDays(MON, 18)], [25, null]])
  })
})
describe('day progress', () => {
  const goal = { id: 'g', effective_from: MON, ...DEFAULT_GOAL } // Monday: water, reading, training, study
  const read = (pages: number, at = '20:00') => ({ id: 'r' + pages + at, book_id: 'b', day: MON, at, pages, minutes: null, notes: '' })
  const studied = (minutes: number, at = '15:00') => ({ id: 's' + minutes, day: MON, at, subject: 'X', topic: '', minutes, method: '', notes: '', productivity: null })
  const habit = (id: string, over = {}) => ({ id, name: id, frequency: 'daily' as const, times_per_week: 7, started_on: MON, archived_on: null, ...over })
  const done = (habit_id: string, at = '07:00') => ({ id: habit_id + at, habit_id, day: MON, at })

  it('counts whole goals only, and keeps the open part apart', () => {
    const p = dayProgress(make({ daily_goals: [goal], water_records: [water(MON, 2500)], reading_sessions: [read(19)] }), MON)
    expect([p.met, p.total, p.ratio]).toEqual([1, 4, 0.25]); expect(p.underway).toBeCloseTo((1 + 0.95) / 4)
  })
  it('does not count goals that were never set', () => {
    expect(dayProgress(make({ water_records: [water(MON, 9000)] }), MON)).toMatchObject({ met: 0, total: 0, ratio: null })
    expect(isComplete(make(), MON)).toBe(false)
    expect(dayProgress(make({ habits: [habit('a')], habit_completions: [done('a')] }), MON)).toMatchObject({ met: 1, total: 1, ratio: 1 })
  })
  it('leaves out goals of 0, rest days, and habits that are weekly, archived or not started', () => {
    const d = make({ daily_goals: [{ ...goal, study_minutes: 0 }], habits: [habit('w', { frequency: 'weekly' }), habit('x', { archived_on: MON }), habit('n', { started_on: '2026-03-09' })] })
    expect(dayProgress(d, MON).parts.map(p => p.key)).toEqual(['water', 'reading', 'training'])
    expect(dayProgress(d, '2026-03-07').parts.map(p => p.key)).toEqual(['water', 'reading'])
  })
  it('knows when the last goal was finished', () => {
    const d = make({ daily_goals: [goal], water_records: [water(MON, 2500), { ...water(MON, 500), at: '23:00' }], reading_sessions: [read(10, '09:00'), read(12, '21:10')], training_sessions: [workout(MON)], study_sessions: [studied(60)] })
    expect(isComplete(d, MON)).toBe(true); expect(completedAt(d, MON)).toBe('21:10')
    expect(completedAt({ ...d, study_sessions: [studied(59)] }, MON)).toBeNull()
  })
})
