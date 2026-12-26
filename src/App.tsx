import type { Session } from '@supabase/supabase-js'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { DEMO_BUILD, demoBackend, supabase, supabaseBackend, type Backend } from './lib/backend'
import { nowClock, uid } from './lib/dates'
import { streak, trackedDays } from './lib/metrics'
import { useReminders } from './lib/reminders'
import { StoreProvider, useStore } from './lib/store'
import Analytics from './pages/Analytics'
import Auth from './pages/Auth'
import Habits from './pages/Habits'
import Journal from './pages/Journal'
import Reading from './pages/Reading'
import Settings from './pages/Settings'
import Study from './pages/Study'
import Today from './pages/Today'
import Training from './pages/Training'
import Water from './pages/Water'
import { Backdrop } from './ui/Backdrop'
import { Celebration } from './ui/Celebration'
import { EASE, Sheet, Toasts } from './ui/bits'
import { Icon, Mark, Wordmark, type IconName } from './ui/Brand'
import { FormsProvider, useForms } from './ui/forms'

// The order of the menu: the day, what gets recorded, and what it adds up to.
const ROUTES = [['today', 'Hoje', 'today'], ['water', 'Água', 'water'], ['reading', 'Leitura', 'reading'], ['training', 'Treino', 'training'], ['study', 'Estudo', 'study'], ['habits', 'Hábitos', 'habits'], ['analytics', 'Análises', 'analytics'], ['journal', 'Diário', 'journal'], ['options', 'Ajustes', 'settings']] as const satisfies readonly (readonly [string, string, IconName])[]
const GROUPS = [ROUTES.slice(0, 1), ROUTES.slice(1, 6), ROUTES.slice(6, 8), ROUTES.slice(8)]
type Route = (typeof ROUTES)[number][0]
const read = (): Route => ROUTES.find(r => r[0] === location.hash.slice(1))?.[0] ?? 'today'

/** Everything that can be recorded, one tap away from any page. */
function QuickAdd({ onClose, go }: { onClose: () => void; go: (r: string) => void }) {
  const { today, put } = useStore()
  const open = useForms()
  const then = (f: () => void) => () => { onClose(); f() }
  const water = (ml: number) => then(() => { put('water_records', { id: uid(), day: today, at: nowClock(), ml }) })
  const line = (icon: IconName, label: string, f: () => void) => <button className="quick-line" onClick={then(f)}><span className="disc"><Icon name={icon} /></span>{label}<Icon name="right" size={18} /></button>
  return (
    <Sheet title="Registrar" onClose={onClose}>
      <div className="quick">
        <div className="quick-water"><span className="disc"><Icon name="water" /></span><span>Água</span><div>{[150, 250, 500].map(ml => <button key={ml} className="btn soft small" onClick={water(ml)}>+{ml} ml</button>)}</div></div>
        {line('water', 'Outra quantidade de água', () => open({ form: 'water' }))}
        {line('reading', 'Leitura', () => open({ form: 'reading' }))}
        {line('training', 'Treino', () => open({ form: 'training' }))}
        {line('study', 'Sessão de estudo', () => open({ form: 'study' }))}
        {line('habits', 'Hábitos de hoje', () => go('habits'))}
        {line('journal', 'Diário', () => go('journal'))}
      </div>
    </Sheet>
  )
}

function Shell({ email, signOut, leaveDemo }: { email?: string; signOut?: () => void; leaveDemo?: () => void }) {
  const { status, error, reload, data, today, demo } = useStore()
  const [route, setRoute] = useState<Route>(read)
  const [sheet, setSheet] = useState<'more' | 'add' | null>(null)
  const still = useReducedMotion()
  useReminders()
  useEffect(() => { const f = () => { setRoute(read()); setSheet(null); window.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  useEffect(() => { document.title = route === 'today' ? 'RUNTAPE' : `${ROUTES.find(r => r[0] === route)![1]} – RUNTAPE` }, [route])
  const go = useCallback((r: string) => { location.hash = r }, [])
  const run = useMemo(() => streak(trackedDays(data), today), [data, today])
  const item = ([k, label, icon]: (typeof ROUTES)[number], where: string) => (
    <a key={k} href={`#${k}`} aria-current={route === k ? 'page' : undefined}>
      {route === k && <motion.i layoutId={`nav-${where}`} transition={{ duration: 0.45, ease: EASE }} />}<Icon name={icon} /><span>{label}</span>
    </a>)
  const rest = [...GROUPS[1], ...GROUPS[3]], inRest = rest.some(r => r[0] === route)
  return (
    <>
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus() }}>Ir para o conteúdo</a>
      <Backdrop />
      <nav className="side" aria-label="Principal">
        <a href="#today" className="logo" aria-label="RUNTAPE, hoje"><Mark /><Wordmark /></a>
        <button className="btn add" disabled={status !== 'ready'} onClick={() => setSheet('add')} aria-haspopup="dialog"><Icon name="plus" /><span>Registrar</span></button>
        {GROUPS.map((g, i) => <div key={i}>{g.map(r => item(r, 'side'))}</div>)}
        {route !== 'today' && status === 'ready' && <p><b className="mono">{run.current}</b><span>{run.current === 1 ? 'dia seguido com registros' : 'dias seguidos com registros'}</span></p>}
      </nav>
      <header className="topbar"><a href="#today" aria-label="RUNTAPE, hoje"><Mark /><Wordmark /></a></header>
      <main id="main" tabIndex={-1}>
        {demo && <p className="demo-bar">Você está vendo dados de exemplo. Experimente à vontade: nada é salvo.{leaveDemo && <button className="text-btn" onClick={leaveDemo}>Sair da prévia</button>}</p>}
        {status === 'loading' ? <div className="loading" role="status"><Mark /><p>Preparando o seu dia</p></div>
          : status === 'error' ? <div className="empty tall" role="alert"><h3>Não foi possível carregar seus registros</h3><p>{error}</p><button className="btn" onClick={reload}>Tentar novamente</button></div>
          : <AnimatePresence mode="wait" initial={false}>
            <motion.div key={route} initial={still ? { opacity: 0 } : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.32, ease: EASE }}>
              {route === 'today' ? <Today go={go} /> : route === 'water' ? <Water /> : route === 'reading' ? <Reading /> : route === 'training' ? <Training /> : route === 'study' ? <Study /> : route === 'habits' ? <Habits />
                : route === 'analytics' ? <Analytics go={go} /> : route === 'journal' ? <Journal /> : <Settings email={email} signOut={signOut} />}
            </motion.div>
          </AnimatePresence>}
      </main>
      <nav className="bottom" aria-label="Principal">
        {item(ROUTES[0], 'bottom')}{item(ROUTES[6], 'bottom')}
        <button className="plus" disabled={status !== 'ready'} onClick={() => setSheet('add')} aria-haspopup="dialog" aria-label="Registrar"><Icon name="plus" size={26} /></button>
        {item(ROUTES[7], 'bottom')}
        <button onClick={() => setSheet('more')} aria-haspopup="dialog" data-on={inRest || undefined}>{inRest && <motion.i layoutId="nav-bottom" transition={{ duration: 0.45, ease: EASE }} />}<Icon name="more" /><span>Mais</span></button>
      </nav>
      <AnimatePresence>
        {sheet === 'more' && <Sheet key="more" title="Ir para" onClose={() => setSheet(null)}><div className="more-list">{rest.map(([k, l, i]) => <a key={k} href={`#${k}`} aria-current={route === k ? 'page' : undefined} onClick={() => setSheet(null)}><span className="disc"><Icon name={i} /></span>{l}</a>)}</div></Sheet>}
        {sheet === 'add' && <QuickAdd key="add" onClose={() => setSheet(null)} go={go} />}
      </AnimatePresence>
      <Celebration />
      <Toasts />
    </>
  )
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  const [demo, setDemo] = useState<Backend | null>(null)
  const [reset, setReset] = useState(false)
  useEffect(() => { if (DEMO_BUILD || !supabase) demoBackend().then(setDemo) }, [])
  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setReset(true)
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  const id = session?.user.id
  const name = (session?.user.user_metadata.name as string | undefined) ?? ''
  const backend = useMemo(() => demo ?? (supabase && id ? supabaseBackend(supabase, id, name) : null), [demo, id]) // eslint-disable-line
  if (reset && supabase) return <Auth reset onReset={() => setReset(false)} demo={() => {}} />
  if (backend) return <StoreProvider key={demo ? 'demo' : id} backend={backend}><FormsProvider><Shell email={demo ? undefined : session?.user.email} signOut={demo ? undefined : () => supabase!.auth.signOut({ scope: 'local' })} leaveDemo={demo && supabase ? () => { setDemo(null); location.hash = '' } : undefined} /></FormsProvider></StoreProvider>
  if (session === undefined || !supabase) return <div className="loading full" role="status"><Mark /><p>Preparando o seu dia</p></div>
  return <Auth demo={() => demoBackend().then(setDemo)} />
}
