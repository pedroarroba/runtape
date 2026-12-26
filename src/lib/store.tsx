import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Backend } from './backend'
import { wasCelebrated } from './celebration'
import { nowClock, today as todayFn } from './dates'
import { isComplete } from './metrics'
import { emptyData, type Data, type Day, type Profile, type TableName, type Tables } from './types'

export interface Toast { id: number; text: string; error?: boolean; undo?: () => void }
interface Store {
  data: Data; profile: Profile; today: Day; clock: string; demo: boolean
  status: 'loading' | 'ready' | 'error'; error: string
  toasts: Toast[]
  /** The day whose completion is on screen, if any. It opens by itself once a day, when a record finishes the last goal. */
  party: Day | null
  celebrate(): void
  endParty(): void
  owner: string
  put<T extends TableName>(table: T, rows: Tables[T] | Tables[T][]): Promise<boolean>
  drop<T extends TableName>(table: T, id: string, label: string): Promise<void>
  /** Deletes without offering undo. For parents whose children go with them. */
  dropForever(table: TableName, ids: string[]): Promise<boolean>
  saveProfile(p: Profile): Promise<boolean>
  say(text: string, opts?: Partial<Toast>): void
  dismiss(id: number): void
  reload(): void
}
const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)

const CHILDREN: Partial<Record<TableName, [TableName, string][]>> = {
  books: [['book_quotes', 'book_id'], ['reading_sessions', 'book_id']],
  training_sessions: [['training_exercises', 'session_id']],
  habits: [['habit_completions', 'habit_id']],
}
const ACTIVITY: TableName[] = ['water_records', 'reading_sessions', 'training_sessions', 'study_sessions', 'habit_completions']
type AnyRow = { id: string } & Record<string, unknown>
const rowsOf = (d: Data, t: TableName) => d[t] as unknown as AnyRow[]
const merge = (d: Data, t: TableName, rows: AnyRow[]): Data => {
  const fresh = new Map(rows.map(r => [r.id, r]))
  const kept = rowsOf(d, t).map(r => { const n = fresh.get(r.id); fresh.delete(r.id); return n ?? r })
  return { ...d, [t]: [...kept, ...fresh.values()] }
}
const without = (d: Data, t: TableName, ids: string[]): Data => {
  const gone = new Set(ids)
  const next = { ...d, [t]: rowsOf(d, t).filter(r => !gone.has(r.id)) } as Data
  for (const [child, fk] of CHILDREN[t] ?? []) (next as Record<string, unknown>)[child] = rowsOf(next, child).filter(r => !gone.has(r[fk] as string))
  return next
}

export function StoreProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  const [data, setData] = useState<Data>(emptyData)
  const [profile, setProfile] = useState<Profile>({ name: '', reminders: {} })
  const [status, setStatus] = useState<Store['status']>('loading')
  const [error, setError] = useState('')
  const [toasts, setToasts] = useState<Toast[]>([])
  const [party, setParty] = useState<Day | null>(null)
  const [now, setNow] = useState({ day: todayFn(), clock: nowClock() })
  const ref = useRef(data); ref.current = data
  const seq = useRef(0)
  const pending = useRef(0)
  const edits = useRef(0)

  const commit = (d: Data) => { ref.current = d; setData(d) }
  const dismiss = useCallback((id: number) => setToasts(t => t.filter(x => x.id !== id)), [])
  const say = useCallback((text: string, opts: Partial<Toast> = {}) => {
    const id = ++seq.current
    setToasts(t => [...t.slice(-2), { id, text, ...opts }])
    setTimeout(() => dismiss(id), opts.undo || opts.error ? 7000 : 3200)
  }, [dismiss])

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setStatus('loading')
    const at = edits.current
    try {
      const r = await backend.load()
      // A change made while the refresh was in flight is newer than what came back.
      if (quiet && (pending.current || at !== edits.current)) return
      commit(r.data); setProfile(r.profile); setStatus('ready')
    } catch (e) {
      if (!quiet) { setError((e as Error).message); setStatus('error') }
    }
  }, [backend])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    const tick = () => setNow(n => { const day = todayFn(), clock = nowClock(); return n.day === day && n.clock === clock ? n : { day, clock } })
    const t = setInterval(tick, 5000)
    let last = Date.now()
    const wake = () => {
      if (document.visibilityState !== 'visible') return
      tick()
      if (!backend.demo && Date.now() - last > 60_000) { last = Date.now(); load(true) }
    }
    document.addEventListener('visibilitychange', wake)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', wake) }
  }, [backend, load])

  /** Shows the change at once, then saves. If saving fails, the stored state is loaded back. */
  const attempt = useCallback(async (next: Data, work: () => Promise<void>) => {
    const before = ref.current
    commit(next); pending.current++; edits.current++
    try { await work(); return true } catch (e) {
      say((e as Error).message, { error: true })
      commit(before)
      setTimeout(() => load(true), 0)
      return false
    } finally { pending.current-- }
  }, [load, say])

  const store = useMemo<Store>(() => ({
    data, profile, today: now.day, clock: now.clock, demo: backend.demo, status, error, toasts, party, owner: backend.owner,
    celebrate: () => setParty(now.day), endParty: () => setParty(null),
    async put(table, rows) {
      const list = Array.isArray(rows) ? rows : [rows]
      if (!list.length) return true
      const open = ACTIVITY.includes(table) && !isComplete(ref.current, now.day)
      const ok = await attempt(merge(ref.current, table, list as unknown as AnyRow[]), () => backend.upsert(table, list))
      if (ok && open && isComplete(ref.current, now.day) && !wasCelebrated(backend.owner, now.day)) setParty(now.day)
      return ok
    },
    async drop(table, id, label) {
      const row = rowsOf(ref.current, table).find(r => r.id === id)
      if (!row) return
      const kids = (CHILDREN[table] ?? []).map(([t, fk]) => [t, rowsOf(ref.current, t).filter(r => r[fk] === id)] as const)
      const ok = await attempt(without(ref.current, table, [id]), () => backend.remove(table, [id]))
      if (!ok) return
      say(label, {
        undo: () => {
          let next = merge(ref.current, table, [row])
          for (const [t, r] of kids) next = merge(next, t, r)
          attempt(next, async () => {
            await backend.upsert(table, [row] as never)
            for (const [t, r] of kids) await backend.upsert(t, r as never)
          })
        },
      })
    },
    async dropForever(table, ids) {
      return !ids.length || attempt(without(ref.current, table, ids), () => backend.remove(table, ids))
    },
    async saveProfile(p) {
      const before = profile
      setProfile(p); edits.current++
      try { await backend.saveProfile(p); return true } catch (e) { setProfile(before); say((e as Error).message, { error: true }); return false }
    },
    say, dismiss, reload: () => load(),
  }), [data, profile, now, status, error, toasts, party, backend, attempt, say, dismiss, load])

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
