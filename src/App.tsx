import type { Session } from '@supabase/supabase-js'
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { DEMO_BUILD, demoBackend, supabase, supabaseBackend, type Backend } from './lib/backend'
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
import { EASE, Sheet, Toasts } from './ui/bits'
import { Icon, Mark, Wordmark, type IconName } from './ui/Brand'
import { FormsProvider } from './ui/forms'

const ROUTES = [['today', 'Hoje', 'today'], ['water', 'Água', 'water'], ['reading', 'Leitura', 'reading'], ['training', 'Treino', 'training'], ['study', 'Estudo', 'study'], ['habits', 'Hábitos', 'habits'], ['analytics', 'Análises', 'analytics'], ['journal', 'Diário', 'journal'], ['options', 'Ajustes', 'settings']] as const satisfies readonly (readonly [string, string, IconName])[]
type Route = (typeof ROUTES)[number][0]
const read = (): Route => ROUTES.find(r => r[0] === location.hash.slice(1))?.[0] ?? 'today'

function Shell({ email, signOut, leaveDemo }: { email?: string; signOut?: () => void; leaveDemo?: () => void }) {
  const { status, error, reload, data, today, demo } = useStore()
  const [route, setRoute] = useState<Route>(read)
  const [more, setMore] = useState(false)
  const still = useReducedMotion()
  const { scrollY } = useScroll()
  const drift = useTransform(scrollY, y => still ? 0 : y * -0.12)
  useReminders()
  useEffect(() => { const f = () => { setRoute(read()); setMore(false); window.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  useEffect(() => { document.title = route === 'today' ? 'RUNTAPE' : `${ROUTES.find(r => r[0] === route)![1]} – RUNTAPE` }, [route])
  const go = useCallback((r: string) => { location.hash = r }, [])
  const run = useMemo(() => streak(trackedDays(data), today), [data, today])
  const item = ([k, label, icon]: (typeof ROUTES)[number], where: string) => (
    <a key={k} href={`#${k}`} aria-current={route === k ? 'page' : undefined}>
      {route === k && <motion.i layoutId={`nav-${where}`} transition={{ duration: 0.45, ease: EASE }} />}<Icon name={icon} /><span>{label}</span>
    </a>)
  const rest = ROUTES.slice(4)
  return (
    <>
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus() }}>Ir para o conteúdo</a>
      <motion.div className="tracks" style={{ y: drift }} aria-hidden="true" />
      <nav className="side" aria-label="Principal">
        <a href="#today" className="logo" aria-label="RUNTAPE, hoje"><Wordmark /></a>
        <div>{ROUTES.map(r => item(r, 'side'))}</div>
        <p><Mark /><span><b className="mono">{run.current}</b> {run.current === 1 ? 'dia gravado' : 'dias gravados'}</span></p>
      </nav>
      <header className="topbar"><a href="#today" aria-label="RUNTAPE, hoje"><Wordmark /></a></header>
      <main id="main" tabIndex={-1}>
        {demo && <p className="demo-bar">Você está vendo dados de exemplo. Experimente à vontade: nada é salvo.{leaveDemo && <button className="text-btn" onClick={leaveDemo}>Sair da prévia</button>}</p>}
        {status === 'loading' ? <div className="loading" role="status"><Mark /><p>Preparando a fita</p></div>
          : status === 'error' ? <div className="empty tall" role="alert"><h3>Não foi possível carregar seus registros</h3><p>{error}</p><button className="btn" onClick={reload}>Tentar novamente</button></div>
          : <AnimatePresence mode="wait" initial={false}>
            <motion.div key={route} initial={still ? { opacity: 0 } : { opacity: 0, x: 22 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
              {route === 'today' ? <Today go={go} /> : route === 'water' ? <Water /> : route === 'reading' ? <Reading /> : route === 'training' ? <Training /> : route === 'study' ? <Study /> : route === 'habits' ? <Habits />
                : route === 'analytics' ? <Analytics go={go} /> : route === 'journal' ? <Journal /> : <Settings email={email} signOut={signOut} />}
            </motion.div>
          </AnimatePresence>}
      </main>
      <nav className="bottom" aria-label="Principal">
        {ROUTES.slice(0, 4).map(r => item(r, 'bottom'))}
        <button onClick={() => setMore(true)} aria-haspopup="dialog" data-on={rest.some(r => r[0] === route) || undefined}>{rest.some(r => r[0] === route) && <motion.i layoutId="nav-bottom" transition={{ duration: 0.45, ease: EASE }} />}<Icon name="more" /><span>Mais</span></button>
      </nav>
      <AnimatePresence>{more && <Sheet title="Ir para" onClose={() => setMore(false)}><div className="more-list">{rest.map(([k, l, i]) => <a key={k} href={`#${k}`} aria-current={route === k ? 'page' : undefined} onClick={() => setMore(false)}><Icon name={i} size={24} />{l}</a>)}</div></Sheet>}</AnimatePresence>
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
  if (session === undefined || !supabase) return <div className="loading full" role="status"><Mark /><p>Preparando a fita</p></div>
  return <Auth demo={() => demoBackend().then(setDemo)} />
}
