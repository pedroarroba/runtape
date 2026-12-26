import { useState } from 'react'
import { plural, today as todayFn } from '../lib/dates'
import { download, toCSV, toJSON } from '../lib/export'
import { goalOn } from '../lib/metrics'
import { useStore } from '../lib/store'
import { DEFAULT_REMINDERS, TABLES, type ReminderKind, type Reminders, type TableName } from '../lib/types'
import { Field, Form, Num } from '../ui/bits'
import { useGoalSaver } from './Water'

const NAMES: Record<TableName, string> = {
  daily_goals: 'Metas diárias', water_records: 'Água', books: 'Livros', book_quotes: 'Citações', reading_sessions: 'Sessões de leitura', training_sessions: 'Treinos', training_exercises: 'Exercícios',
  study_sessions: 'Sessões de estudo', knowledge_notes: 'Fichas de conhecimento', habits: 'Hábitos', habit_completions: 'Registros de hábitos', journal_entries: 'Diário',
}
const DAYS: [number, string][] = [[1, 'Seg'], [2, 'Ter'], [3, 'Qua'], [4, 'Qui'], [5, 'Sex'], [6, 'Sáb'], [0, 'Dom']]
const KINDS: [ReminderKind, string][] = [['water', 'Água'], ['reading', 'Leitura'], ['study', 'Estudo'], ['training', 'Treino']]

export default function Settings({ email, signOut }: { email?: string; signOut?: () => void }) {
  const { data, profile, today, saveProfile, say, demo } = useStore()
  const saveGoals = useGoalSaver()
  const [name, setName] = useState(profile.name)
  const [g, setG] = useState(() => { const { id, effective_from, ...x } = goalOn(data, today); return x as { [K in keyof typeof x]: K extends 'training_days' ? number[] : number | null } })
  const [rem, setRem] = useState<Reminders>(() => Object.fromEntries(KINDS.map(([k]) => [k, { ...DEFAULT_REMINDERS[k], ...profile.reminders[k] }])) as Reminders)
  const [table, setTable] = useState<TableName>('water_records')
  const [perm, setPerm] = useState(() => 'Notification' in window ? Notification.permission : 'unsupported')
  const patch = (k: ReminderKind, v: Partial<Reminders['water']>) => setRem(r => ({ ...r, [k]: { ...r[k], ...v } }))
  const save = async (file: string, text: string, type: string) => { try { await download(file, text, type) } catch (e) { say((e as Error).message || 'O arquivo não foi salvo.', { error: true }) } }
  const numGoal = (k: 'water_ml' | 'reading_pages' | 'study_minutes' | 'training_minutes' | 'habits_percent', label: string, max: number, hint?: string, step = 1) =>
    <Field label={label} hint={hint}><Num value={g[k]} onChange={v => setG(x => ({ ...x, [k]: v }))} min={0} max={max} step={step} required /></Field>
  return (
    <div className="page settings">
      <header className="page-head"><h1>Ajustes</h1></header>
      <section><div><h2>Metas diárias</h2><p>Sua pontuação diária é a média destas metas. Uma meta igual a 0 fica de fora. As mudanças valem a partir de hoje, e os dias anteriores mantêm as metas que tinham.</p></div>
        <Form submit="Salvar metas" onSave={async () => { if (Object.values(g).some(v => v === null)) return 'Preencha todas as metas ou digite 0.'; if (await saveGoals(g as never)) say('Metas salvas') }}>
          <div className="pair">{numGoal('water_ml', 'Água, em ml', 20000, undefined, 50)}{numGoal('reading_pages', 'Leitura, em páginas', 2000)}</div>
          <div className="pair">{numGoal('study_minutes', 'Estudo, em minutos', 1440)}{numGoal('training_minutes', 'Treino, em minutos', 1440)}</div>
          <Field label="Dias de treino" group><div className="chips">{DAYS.map(([d, l]) => <button key={d} type="button" className="chip" aria-pressed={g.training_days.includes(d)} onClick={() => setG(x => ({ ...x, training_days: x.training_days.includes(d) ? x.training_days.filter(y => y !== d) : [...x.training_days, d].sort() }))}>{l}</button>)}</div></Field>
          {numGoal('habits_percent', 'Hábitos diários a cumprir, em %', 100)}
        </Form></section>
      <section><div><h2>Lembretes</h2><p>Um aviso discreto no horário que você escolher, e só se a meta ainda não tiver sido cumprida. Os lembretes funcionam enquanto o RUNTAPE estiver aberto em uma aba. {demo && 'Nesta prévia, eles ficam desligados.'}</p></div>
        <Form submit="Salvar lembretes" onSave={async () => {
          if (Object.values(rem).some(r => r.on) && 'Notification' in window && Notification.permission === 'default' && !demo) setPerm(await Notification.requestPermission())
          if (await saveProfile({ ...profile, reminders: rem })) say('Lembretes salvos')
        }}>
          {KINDS.map(([k, l]) => <div key={k} className="reminder">
            <label className="check"><input type="checkbox" checked={rem[k].on} onChange={e => patch(k, { on: e.target.checked })} /><span>{l}</span></label>
            {rem[k].on && <div><label>{k === 'water' ? 'Das' : 'Às'} <input type="time" className="mono" required value={rem[k].at} onChange={e => patch(k, { at: e.target.value })} /></label>
              {k === 'water' && <><label>às <input type="time" className="mono" required value={rem.water.until} onChange={e => patch(k, { until: e.target.value })} /></label><label>a cada <select value={rem.water.every} onChange={e => patch(k, { every: Number(e.target.value) })}>{[1, 2, 3, 4].map(n => <option key={n} value={n}>{plural(n, 'hora')}</option>)}</select></label></>}</div>}
          </div>)}
          {perm === 'denied' && <p className="quiet">Seu navegador bloqueia as notificações desta página, então os lembretes aparecem somente dentro do app.</p>}
        </Form></section>
      <section><div><h2>Exportar</h2><p>Seus registros são seus. O JSON contém tudo. O CSV abre em planilhas, com um tipo de registro por vez.</p></div>
        <div className="export">
          <button className="btn" onClick={() => save(`runtape-${todayFn()}.json`, toJSON(data, profile), 'application/json')}>Exportar tudo em JSON</button>
          <div><label><span className="sr">Registros para exportar</span><select value={table} onChange={e => setTable(e.target.value as TableName)}>{TABLES.map(t => <option key={t} value={t}>{NAMES[t]} ({data[t].length})</option>)}</select></label>
            <button className="btn quiet" disabled={!data[table].length} onClick={() => save(`runtape-${NAMES[table].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ /g, '-')}-${todayFn()}.csv`, toCSV(data, table), 'text/csv')}>Exportar em CSV</button></div>
        </div></section>
      <section><div><h2>Perfil</h2>{email && <p>Conta: {email}</p>}</div>
        <Form submit="Salvar nome" onSave={async () => { if (await saveProfile({ ...profile, name: name.trim() })) say('Nome salvo') }} extra={signOut && <button type="button" className="btn quiet" onClick={signOut}>Sair</button>}>
          <Field label="Nome"><input maxLength={80} value={name} onChange={e => setName(e.target.value)} /></Field>
        </Form></section>
    </div>
  )
}
