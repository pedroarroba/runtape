import { useEffect } from 'react'
import { minutesOf } from './dates'
import { dayParts } from './metrics'
import { useStore } from './store'
import { DEFAULT_REMINDERS, type Reminder, type ReminderKind } from './types'

const TEXT: Record<ReminderKind, string> = { water: 'Hora de beber um copo de água', reading: 'Que tal ler algumas páginas hoje?', study: 'Hora de estudar', training: 'Hora de treinar' }
const GRACE = 20 // minutes

/** The latest reminder time that has come in the last few minutes, if any. */
export function dueSlot(r: Reminder, clock: string): number | null {
  if (!r.on) return null
  const now = minutesOf(clock), slots = [minutesOf(r.at)]
  if (r.every) for (let t = slots[0] + r.every * 60; t <= minutesOf(r.until ?? '21:00'); t += r.every * 60) slots.push(t)
  return slots.filter(s => now >= s && now < s + GRACE).pop() ?? null
}

/** Reminds at the chosen time, once, and only while that goal is still open. Works while the app is open. */
export function useReminders() {
  const { data, profile, today, clock, status, say, demo } = useStore()
  useEffect(() => {
    if (status !== 'ready' || demo) return
    const open = new Set(dayParts(data, today).filter(p => p.ratio < 1).map(p => p.key))
    for (const k of Object.keys(TEXT) as ReminderKind[]) {
      const slot = dueSlot({ ...DEFAULT_REMINDERS[k], ...profile.reminders[k] }, clock)
      if (slot === null || !open.has(k)) continue
      const key = `runtape-reminded-${k}`, stamp = `${today}-${slot}`
      try { if (localStorage.getItem(key) === stamp) continue; localStorage.setItem(key, stamp) } catch { continue }
      if (document.visibilityState === 'hidden' && 'Notification' in window && Notification.permission === 'granted') {
        try { new Notification('RUNTAPE', { body: TEXT[k], tag: key, silent: true }); continue } catch { /* Android needs a service worker; show it in the app */ }
      }
      say(TEXT[k])
    }
  }, [clock, today, status]) // eslint-disable-line
}
