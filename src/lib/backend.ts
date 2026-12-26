import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { TABLES, emptyData, type Data, type Profile, type TableName, type Tables } from './types'

export interface Backend {
  demo: boolean
  /** Tells one account from another in what is kept on this device. */
  owner: string
  load(): Promise<{ data: Data; profile: Profile }>
  upsert<T extends TableName>(table: T, rows: Tables[T][]): Promise<void>
  remove(table: TableName, ids: string[]): Promise<void>
  saveProfile(p: Profile): Promise<void>
}

export const DEMO_BUILD = import.meta.env.MODE === 'demo'
// Public values: they only identify the project. Row level security protects the data.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'https://jyxivmppfyqswhrswnvs.supabase.co'
const key = (import.meta.env.VITE_SUPABASE_KEY as string | undefined) ?? 'sb_publishable_wODtK5IDg8Ef9bn2koySjg_UyMSo1_V'
export const supabase: SupabaseClient | null = !DEMO_BUILD && url && key ? createClient(url, key) : null

const PAGE = 1000
const readable = (e: { message: string; code?: string }): Error => {
  if (/fetch|network|load failed/i.test(e.message)) return new Error('Sem conexão. Sua última alteração não foi salva.')
  if (e.code === '23505') return new Error('Isso já foi salvo em outro dispositivo. Os dados foram atualizados.')
  if (e.code === '23514' || e.code === '22003') return new Error('Um dos valores está fora do limite permitido. Nada foi salvo.')
  if (/jwt|expired/i.test(e.message)) return new Error('Sua sessão expirou. Entre novamente.')
  console.error(e)
  return new Error('Algo deu errado. Nada foi salvo. Tente novamente.')
}

export function supabaseBackend(sb: SupabaseClient, userId: string, fallbackName: string): Backend {
  const loadTable = async (t: TableName) => {
    const rows: Record<string, unknown>[] = []
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await sb.from(t).select('*').order('created_at').order('id').range(from, from + PAGE - 1)
      if (error) throw readable(error)
      rows.push(...data)
      if (data.length < PAGE) break
    }
    return rows.map(({ user_id, created_at, ...r }) => {
      if (typeof r.at === 'string') r.at = r.at.slice(0, 5)
      return r
    })
  }
  return {
    demo: false, owner: userId,
    async load() {
      const [profile, ...tables] = await Promise.all([
        sb.from('profiles').select('name,reminders').maybeSingle(),
        ...TABLES.map(loadTable),
      ])
      if (profile.error) throw readable(profile.error)
      const data = emptyData() as Record<TableName, unknown[]>
      TABLES.forEach((t, i) => { data[t] = tables[i] })
      return { data: data as Data, profile: (profile.data as Profile | null) ?? { name: fallbackName, reminders: {} } }
    },
    async upsert(table, rows) {
      if (!rows.length) return
      const { error } = await sb.from(table).upsert(rows.map(r => ({ ...r, user_id: userId })) as never)
      if (error) throw readable(error)
    },
    async remove(table, ids) {
      if (!ids.length) return
      const { error } = await sb.from(table).delete().in('id', ids)
      if (error) throw readable(error)
    },
    async saveProfile(p) {
      const { error } = await sb.from('profiles').upsert({ user_id: userId, name: p.name, reminders: p.reminders })
      if (error) throw readable(error)
    },
  }
}

/** Sample data held in memory only. Changes work, and disappear when the page closes. */
export async function demoBackend(): Promise<Backend> {
  const { sampleData } = await import('./demo')
  const data = sampleData()
  return {
    demo: true, owner: 'demo',
    load: async () => ({ data, profile: { name: 'Alex', reminders: {} } }),
    upsert: async () => {}, remove: async () => {}, saveProfile: async () => {},
  }
}
