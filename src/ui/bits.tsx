import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useStore } from '../lib/store'
import { Icon } from './Brand'

export const EASE = [0.22, 0.8, 0.24, 1] as const

/** Rolls from the previous value to the next, so a change reads as movement and not as a swap. */
export function Counter({ value, format = n => String(Math.round(n)) }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const from = useRef(0)
  const still = useReducedMotion()
  const fmt = useRef(format); fmt.current = format
  useEffect(() => {
    if (still) { from.current = value; if (ref.current) ref.current.textContent = fmt.current(value); return }
    const c = animate(from.current, value, { duration: 0.9, ease: EASE, onUpdate: v => { from.current = v; if (ref.current) ref.current.textContent = fmt.current(v) } })
    return () => c.stop()
  }, [value, still])
  return <><span ref={ref} aria-hidden="true">{format(from.current)}</span><span className="sr">{format(value)}</span></>
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const wide = matchMedia('(min-width: 760px)').matches
  const still = useReducedMotion()
  // The content comes in once the dialog is open, because a field can only take the focus then.
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); setReady(true) }, [])
  const off = still ? { opacity: 0 } : wide ? { x: '100%' } : { y: '100%' }
  return (
    <motion.dialog ref={ref} className="sheet" aria-labelledby={id} onCancel={e => { e.preventDefault(); onClose() }}
      onPointerDown={e => { if (e.target === ref.current) onClose() }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
      <motion.div className="sheet-body" initial={off} animate={{ x: 0, y: 0, opacity: 1 }} exit={off} transition={{ duration: 0.42, ease: EASE }}>
        <header><h2 id={id}>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Fechar"><Icon name="close" /></button></header>
        {ready && children}
      </motion.div>
    </motion.dialog>
  )
}

export function Form({ children, onSave, submit = 'Salvar', extra }: { children: ReactNode; onSave: () => Promise<string | void> | string | void; submit?: string; extra?: ReactNode }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return
    setBusy(true); setError('')
    const msg = await onSave()
    if (msg) setError(msg)
    setBusy(false)
  }
  return (
    <form onSubmit={go}>
      <div className="fields">{children}</div>
      <footer>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Salvando…' : submit}</button>{extra}
      </footer>
    </form>
  )
}

export function Field({ label, hint, children, group }: { label: string; hint?: string; children: ReactNode; group?: boolean }) {
  const inner = <><span className="label">{label}</span>{children}{hint && <span className="hint">{hint}</span>}</>
  return group ? <div className="field" role="group" aria-label={label}>{inner}</div> : <label className="field">{inner}</label>
}
type NumProps = { value: number | null; onChange: (n: number | null) => void; min?: number; max?: number; step?: number; required?: boolean; placeholder?: string; label?: string; autoFocus?: boolean }
export function Num({ value, onChange, min = 0, max, step = 1, required, placeholder, label, autoFocus }: NumProps) {
  return <input className="mono" type="number" inputMode={step % 1 ? 'decimal' : 'numeric'} min={min} max={max} step={step} required={required} placeholder={placeholder} aria-label={label} autoFocus={autoFocus}
    value={value ?? ''} onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))} />
}

/** Pick from a list, or type a new option of your own. */
export function Chips({ options, value, onChange, multi, addLabel }: { options: string[]; value: string[]; onChange: (v: string[]) => void; multi?: boolean; addLabel?: string }) {
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const all = [...new Set([...options, ...value])]
  const toggle = (o: string) => onChange(multi ? (value.includes(o) ? value.filter(x => x !== o) : [...value, o]) : [o])
  const add = () => {
    const t = text.trim(), known = all.find(o => o.toLowerCase() === t.toLowerCase())
    if (t && !value.includes(known ?? t)) toggle(known ?? t)
    setText(''); setAdding(false)
  }
  return (
    <div className="chips">
      {all.map(o => <button type="button" key={o} className="chip" aria-pressed={value.includes(o)} onClick={() => toggle(o)}>{o}</button>)}
      {addLabel && (adding
        ? <input className="chip-input" autoFocus maxLength={60} value={text} aria-label={addLabel} onChange={e => setText(e.target.value)} onBlur={add}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); setText(''); setAdding(false) } }} />
        : <button type="button" className="chip add" onClick={() => setAdding(true)}><Icon name="plus" size={14} />{addLabel}</button>)}
    </div>
  )
}

export function Scale({ value, onChange, low, high, label }: { value: number | null; onChange: (n: number | null) => void; low: string; high: string; label: string }) {
  return (
    <div className="scale">
      <div>{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} aria-label={`${label}: ${n} de 5`} aria-pressed={value === n} data-on={value !== null && n <= value} onClick={() => onChange(value === n ? null : n)}>{n}</button>)}</div>
      <p><span>{low}</span><span>{high}</span></p>
    </div>
  )
}

export function Stars({ value, onChange }: { value: number | null; onChange?: (n: number | null) => void }) {
  const star = (on: boolean) => <svg viewBox="0 0 20 20" width="20" height="20" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true"><path d="M10 2.5l2.3 5 5.4.6-4 3.7 1.1 5.3L10 14.4l-4.8 2.7 1.1-5.3-4-3.7 5.4-.6z" /></svg>
  if (!onChange) return <span className="stars" role="img" aria-label={value ? `${value} de 5 estrelas` : 'Sem avaliação'}>{[1, 2, 3, 4, 5].map(n => <span key={n}>{star(n <= (value ?? 0))}</span>)}</span>
  return <span className="stars">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} aria-label={`${n} estrela${n > 1 ? 's' : ''}`} aria-pressed={value === n} onClick={() => onChange(value === n ? null : n)}>{star(n <= (value ?? 0))}</button>)}</span>
}

export function Tabs<T extends string>({ id, tabs, value, onChange }: { id: string; tabs: [T, string][]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="tabs" role="group" aria-label="Visualizações">
      {tabs.map(([k, l]) => (
        <button key={k} aria-pressed={k === value} onClick={() => onChange(k)}>{l}{k === value && <motion.i layoutId={`tab-${id}`} transition={{ duration: 0.4, ease: EASE }} />}</button>
      ))}
    </div>
  )
}

export function Empty({ title, children, action, onAction }: { title: string; children: ReactNode; action?: string; onAction?: () => void }) {
  return <div className="empty"><h3>{title}</h3><p>{children}</p>{action && <button className="btn" onClick={onAction}>{action}</button>}</div>
}

export function RowActions({ label, onEdit, onDelete }: { label: string; onEdit?: () => void; onDelete: () => void }) {
  return (
    <span className="row-actions">
      {onEdit && <button className="icon-btn" onClick={onEdit} aria-label={`Editar ${label}`}><Icon name="edit" size={17} /></button>}
      <button className="icon-btn" onClick={onDelete} aria-label={`Excluir ${label}`}><Icon name="trash" size={17} /></button>
    </span>
  )
}

export const Stat = ({ label, value, format, note }: { label: string; value: number; format?: (n: number) => string; note?: string }) => (
  <div className="stat"><dd><Counter value={value} format={format} /></dd><dt>{label}{note && <small>{note}</small>}</dt></div>
)

export function Toasts() {
  const { toasts, dismiss } = useStore()
  return (
    <div className="toasts" aria-live="polite">
      <AnimatePresence>
        {toasts.map(t => (
          <motion.div key={t.id} layout className="toast" data-error={t.error || undefined} role={t.error ? 'alert' : undefined} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.3, ease: EASE }}>
            <span>{t.text}</span>
            {t.undo && <button onClick={() => { t.undo!(); dismiss(t.id) }}>Desfazer</button>}
            {!t.undo && <button onClick={() => dismiss(t.id)} aria-label="Dispensar"><Icon name="close" size={15} /></button>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
