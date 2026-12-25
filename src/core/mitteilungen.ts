// MITTEILUNGEN über den Life-Worker: Der Fokus-Timer meldet sich auch bei gesperrtem iPhone.
// Auf dem iPhone geht das nur in der App vom Home-Bildschirm (ab iOS 16.4) und nur nach deiner Erlaubnis.
import { useEffect, useState } from 'react'
import { DienstFehler, dienst, frageDienst } from './dienst'

const AN = 'mitteilungenAn' // localStorage: gilt nur für dieses Gerät
const GEAENDERT = 'mitteilungen-geaendert'

export const kannMitteilungen = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export const mitteilungenAn = () => {
  try {
    return localStorage.getItem(AN) === 'an' && dienst() !== null && kannMitteilungen() && Notification.permission === 'granted'
  } catch {
    return false
  }
}
function merke(an: boolean) {
  try {
    if (an) localStorage.setItem(AN, 'an')
    else localStorage.removeItem(AN)
  } catch {
    // privater Modus
  }
  window.dispatchEvent(new Event(GEAENDERT))
}

export function useMitteilungen(): boolean {
  const [an, setAn] = useState(mitteilungenAn)
  useEffect(() => {
    const neu = () => setAn(mitteilungenAn())
    for (const e of [GEAENDERT, 'dienst-geaendert']) window.addEventListener(e, neu)
    return () => {
      for (const e of [GEAENDERT, 'dienst-geaendert']) window.removeEventListener(e, neu)
    }
  }, [])
  return an
}

/** Einschalten. Direkt beim Antippen aufrufen, sonst fragt iOS nicht nach der Erlaubnis. */
export async function schalteMitteilungenAn() {
  if (!kannMitteilungen()) throw new DienstFehler('geraet', 'Das geht nur in der App vom Home-Bildschirm. In Safari: Teilen → „Zum Home-Bildschirm“.')
  if ((await Notification.requestPermission()) !== 'granted') throw new DienstFehler('erlaubnis', 'Mitteilungen sind nicht erlaubt. Ändern kannst du das am iPhone unter Einstellungen → Mitteilungen → Life.')
  const { schluessel } = await frageDienst<{ schluessel: string }>('/push/schluessel')
  const sw = await navigator.serviceWorker.ready
  // Ein altes Abo gehört evtl. zu einem anderen Worker-Schlüssel: neu anmelden
  await (await sw.pushManager.getSubscription())?.unsubscribe()
  const abo = await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: schluessel })
  await frageDienst('/push/an', abo.toJSON())
  merke(true)
}

export async function schalteMitteilungenAus() {
  merke(false)
  const abo = await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription()
  if (!abo) return
  await frageDienst('/push/aus', { endpoint: abo.endpoint }).catch(() => {})
  await abo.unsubscribe()
}

export const testeMitteilung = () => frageDienst<{ geschickt: number }>('/push/test')

// ---------- Timer ----------

export interface TimerWunsch {
  um: number // ms
  titel: string
  text: string
}
let kette: Promise<unknown> = Promise.resolve()

/** Timer beim Worker stellen (oder mit null abbrechen). Der Reihe nach, damit Start und Stopp sich nicht überholen. */
export function stelleMitteilung(t: TimerWunsch | null): Promise<void> {
  const los = kette.then(async () => {
    await frageDienst(t ? '/timer/stellen' : '/timer/aus', t ?? {})
  })
  kette = los.catch(() => {})
  return los
}
