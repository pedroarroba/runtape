import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { supabase } from '../lib/backend'
import { Field, Form } from '../ui/bits'
import { Lanes } from '../ui/Backdrop'
import { Wordmark } from '../ui/Brand'

type Mode = 'in' | 'up' | 'forgot' | 'reset'
const explain = (m: string) =>
  /invalid login/i.test(m) ? 'E-mail ou senha incorretos.' : /not confirmed/i.test(m) ? 'Confirme seu e-mail primeiro. O link está na sua caixa de entrada.' :
  /already registered/i.test(m) ? 'Este e-mail já tem uma conta. Entre com ela.' : /rate limit|security purposes/i.test(m) ? 'Muitos e-mails foram enviados. Aguarde alguns minutos e tente novamente.' :
  /fetch|network/i.test(m) ? 'Sem conexão. Tente novamente quando estiver on-line.' : /should be different/i.test(m) ? 'A nova senha precisa ser diferente da atual.' :
  /password/i.test(m) ? 'Escolha uma senha mais forte.' : /email/i.test(m) ? 'Este e-mail não é válido.' : 'Algo deu errado. Tente novamente.'
const redirect = () => location.protocol.startsWith('http') ? { redirectTo: location.origin + location.pathname } : {}

export default function Auth({ demo, reset, onReset }: { demo: () => void; reset?: boolean; onReset?: () => void }) {
  const [mode, setMode] = useState<Mode>(reset ? 'reset' : 'in')
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [sent, setSent] = useState('')
  const auth = supabase!.auth
  const submit = async () => {
    try {
      if (mode === 'in') { const { error } = await auth.signInWithPassword({ email, password }); return error ? explain(error.message) : undefined }
      if (mode === 'up') {
        const { data, error } = await auth.signUp({ email, password, options: { data: { name: name.trim() }, emailRedirectTo: redirect().redirectTo } })
        if (error) return explain(error.message)
        if (!data.session) { setSent(`Enviamos um link de confirmação para ${email}. Abra o link e depois volte aqui para entrar.`); setMode('in') }
        return
      }
      if (mode === 'forgot') { const { error } = await auth.resetPasswordForEmail(email, redirect()); if (error) return explain(error.message); setSent(`Se ${email} tiver uma conta, você receberá um link para criar uma nova senha.`); setMode('in'); return }
      const { error } = await auth.updateUser({ password }); if (error) return explain(error.message); onReset?.()
    } catch (e) { return explain((e as Error).message) }
  }
  const go = (m: Mode) => { setMode(m); setSent('') }
  const title = { in: 'Entrar', up: 'Criar sua conta', forgot: 'Redefinir senha', reset: 'Escolher uma nova senha' }[mode]
  return (
    <main className="auth">
      <section className="auth-brand">
        <Wordmark className="wordmark" />
        <h1><span>Registre seus dias.</span> <span>Construa seu progresso.</span> <span>Torne-se alguém diferente.</span></h1>
        <Lanes className="auth-mark" />
      </section>
      <section className="auth-form">
        <AnimatePresence mode="wait" initial={false}><motion.div key={mode} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          <h2>{title}</h2>
          {sent && <p className="sent" role="status">{sent}</p>}
          <Form submit={{ in: 'Entrar', up: 'Criar conta', forgot: 'Enviar link', reset: 'Salvar senha' }[mode]} onSave={submit}>
            {mode === 'up' && <Field label="Como podemos te chamar?"><input required maxLength={80} autoComplete="given-name" value={name} onChange={e => setName(e.target.value)} /></Field>}
            {mode !== 'reset' && <Field label="E-mail"><input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value.trim())} /></Field>}
            {mode !== 'forgot' && <Field label="Senha" hint={mode === 'in' ? undefined : 'Pelo menos 8 caracteres'}><input type="password" required minLength={mode === 'in' ? undefined : 8} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} /></Field>}
          </Form>
          <p className="auth-links">
            {mode === 'in' && <><button className="text-btn" onClick={() => go('up')}>Criar uma conta</button><button className="text-btn" onClick={() => go('forgot')}>Esqueci a senha</button></>}
            {(mode === 'up' || mode === 'forgot') && <button className="text-btn" onClick={() => go('in')}>Voltar para o início</button>}
          </p>
        </motion.div></AnimatePresence>
        {mode !== 'reset' && <button className="auth-demo" onClick={demo}>Conhecer com dados de exemplo<small>Sem criar conta. Nada é salvo.</small></button>}
      </section>
    </main>
  )
}
