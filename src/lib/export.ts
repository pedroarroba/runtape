import { PERF } from './entries'
import { currentPage } from './metrics'
import { TABLES, type Data, type Profile, type TableName } from './types'

const COLUMNS: Record<string, string> = {
  day: 'data', at: 'hora', ml: 'ml', effective_from: 'vale_a_partir_de', water_ml: 'agua_ml', reading_pages: 'paginas', study_minutes: 'estudo_min', training_minutes: 'treino_min', training_days: 'dias_de_treino', habits_percent: 'habitos_porcentagem',
  title: 'titulo', author: 'autor', total_pages: 'total_de_paginas', current_page: 'pagina_atual', status: 'situacao', started_on: 'inicio', finish_by: 'terminar_ate', completed_on: 'conclusao', rating: 'nota', review: 'resenha',
  book: 'livro', habit: 'habito', text: 'texto', page: 'pagina', pages: 'paginas', minutes: 'minutos', notes: 'observacoes', type: 'tipo', muscle_groups: 'grupos_musculares', intensity: 'intensidade', performance: 'desempenho', performance_note: 'comentario',
  position: 'ordem', name: 'nome', sets: 'series', reps: 'repeticoes', weight_kg: 'carga_kg', subject: 'assunto', topic: 'topico', method: 'metodo', productivity: 'produtividade', kind: 'categoria', body: 'conteudo', resolved: 'resolvido',
  frequency: 'frequencia', times_per_week: 'vezes_por_semana', archived_on: 'arquivado_em', mood: 'humor', how: 'como_foi', accomplished: 'conquistas', better: 'a_melhorar', learned: 'aprendizados', grateful: 'gratidao',
}
const VALUES: Record<string, Record<string, string>> = {
  status: { reading: 'lendo', completed: 'concluído', paused: 'pausado' }, performance: PERF, frequency: { daily: 'diário', weekly: 'semanal' },
  kind: { concept: 'conceito', idea: 'ideia', lesson: 'lição', question: 'pergunta', research: 'pesquisar depois' },
}
const DAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const cell = (col: string, v: unknown): string => {
  let s = v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? 'sim' : 'não') : typeof v === 'number' ? String(v).replace('.', ',')
    : Array.isArray(v) ? (col === 'training_days' ? v.map(d => DAYS[d]) : v).join(', ') : VALUES[col]?.[v as string] ?? String(v)
  // A spreadsheet would run text that starts like a formula.
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
/** Semicolons and decimal commas, which is what Excel and Sheets expect in Brazil. */
export function toCSV(data: Data, table: TableName): string {
  const names = new Map(data.books.map(b => [b.id, b.title])), habits = new Map(data.habits.map(h => [h.id, h.name]))
  const rows = (data[table] as unknown as Record<string, unknown>[]).map(r => {
    const { cover, tone, start_page, ...rest } = r
    if (table === 'books') return { ...rest, current_page: currentPage(data, r as never) }
    if (r.book_id) return { ...rest, book: names.get(r.book_id as string) }
    if (r.habit_id) return { ...rest, habit: habits.get(r.habit_id as string) }
    return rest
  }) as Record<string, unknown>[]
  if (!rows.length) return ''
  const cols = Object.keys(rows[0])
  // The mark at the start tells Excel that the file is UTF-8.
  return '\ufeff' + [cols.map(c => COLUMNS[c] ?? c).join(';'), ...rows.map(r => cols.map(c => cell(c, r[c])).join(';'))].join('\r\n')
}
export const toJSON = (data: Data, profile: Profile): string =>
  JSON.stringify({ app: 'RUNTAPE', version: 1, exported_at: new Date().toISOString(), profile, ...Object.fromEntries(TABLES.map(t => [t, data[t]])) }, null, 2)

type Saver = { save(o: { filename: string; data: Blob }): Promise<unknown> }
export async function download(filename: string, text: string, type: string): Promise<void> {
  const blob = new Blob([text], { type })
  const host = (window as unknown as { claude?: { use(n: string): Promise<Saver | null> } }).claude
  if (host) {
    const d = await host.use('downloads')
    if (!d) throw new Error('O download não está disponível nesta prévia.')
    await d.save({ filename, data: blob }); return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = filename; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
