// Ausdauer: Pläne aus Abschnitten, Stoppuhr und das Führen durch die Abschnitte. Logik ohne Anzeige.
import { db, type AusdauerAbschnitt, type AusdauerPlan, type Menge, type ProgrammBezug, type Workout } from '../../core/db'
import { neueId } from '../../core/datum'
import { zahl } from '../../core/format'
import { passendesWorkout } from '../../core/garmin'

/** Ein einzelner Abschnitt beim Laufen, z. B. "Schnell, 400 m, 3 von 6". */
export interface Phase {
  name: string
  menge: Menge
  pause: boolean
  nr?: number
  von?: number
}

/** Die laufende Stoppuhr. Liegt in den Einstellungen, damit sie einen Neustart der App übersteht. */
export interface AusdauerLauf {
  name?: string // Name des Plans, fehlt bei freier Stoppuhr
  art: string
  start: number
  pausiertMs: number
  pausiertSeit?: number
  phasen?: Phase[]
  phase: number // aktueller Abschnitt; gleich phasen.length = geschafft
  phaseStartMs: number
  programm?: ProgrammBezug
}

export const LAUF_KEY = 'ausdauerLauf'

export function neuerAusdauerPlan(sortierung: number): AusdauerPlan {
  return {
    id: neueId(),
    name: 'Neuer Ausdauer-Plan',
    art: 'Laufen',
    sortierung,
    abschnitte: [
      { id: neueId(), name: 'Aufwärmen', menge: { einheit: 'zeit', wert: 600 } },
      { id: neueId(), name: 'Schnell', menge: { einheit: 'strecke', wert: 400 }, wdh: 6, pause: { einheit: 'zeit', wert: 90 }, pauseName: 'Locker' },
      { id: neueId(), name: 'Auslaufen', menge: { einheit: 'zeit', wert: 300 } },
    ],
  }
}

/** Löst Wiederholungen auf: 6 × (Belastung + Pause), ohne Pause nach der letzten Belastung. */
export function phasenAus(abschnitte: AusdauerAbschnitt[]): Phase[] {
  return abschnitte.flatMap((a): Phase[] => {
    const von = a.wdh ?? 1
    if (von <= 1) return [{ name: a.name, menge: a.menge, pause: false }]
    return Array.from({ length: von }, (_, i) => i + 1).flatMap((nr) => [
      { name: a.name, menge: a.menge, pause: false, nr, von },
      ...(nr < von && a.pause ? [{ name: a.pauseName || 'Pause', menge: a.pause, pause: true, nr, von }] : []),
    ])
  })
}

/** 90 -> "1:30", 3725 -> "1:02:05" */
export function uhrText(sek: number): string {
  const s = Math.max(0, Math.round(sek))
  const h = Math.floor(s / 3600)
  const min = Math.floor((s % 3600) / 60)
  const rest = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(min).padStart(2, '0')}:${rest}` : `${min}:${rest}`
}

export const mengeText = (m: Menge) => (m.einheit === 'zeit' ? uhrText(m.wert) : m.wert >= 1000 ? `${zahl(m.wert / 1000, 2)} km` : `${zahl(m.wert)} m`)

export const abschnittText = (a: AusdauerAbschnitt) =>
  (a.wdh ?? 1) > 1 ? `${a.wdh} × ${mengeText(a.menge)}${a.pause ? ` · ${mengeText(a.pause)} ${a.pauseName || 'Pause'}` : ''}` : mengeText(a.menge)

/** "Laufen · 25 min + 2,4 km" */
export function planText(p: AusdauerPlan): string {
  const phasen = phasenAus(p.abschnitte)
  const summe = (e: Menge['einheit']) => phasen.reduce((n, x) => n + (x.menge.einheit === e ? x.menge.wert : 0), 0)
  const sek = summe('zeit')
  const m = summe('strecke')
  const umfang = [sek ? (sek < 60 ? `${sek} s` : `${Math.round(sek / 60)} min`) : '', m ? mengeText({ einheit: 'strecke', wert: m }) : ''].filter(Boolean).join(' + ')
  return [p.art, umfang].filter(Boolean).join(' · ')
}

// ---------- Stoppuhr ----------

export const starteLauf = (art: string, plan?: AusdauerPlan, programm?: ProgrammBezug, jetzt = Date.now()): AusdauerLauf => ({
  art: plan?.art ?? art,
  name: plan?.name,
  start: jetzt,
  pausiertMs: 0,
  phasen: plan ? phasenAus(plan.abschnitte) : undefined,
  phase: 0,
  phaseStartMs: 0,
  programm,
})

/** Bewegungszeit in ms, ohne Pausen. */
export const laufMs = (l: AusdauerLauf, jetzt = Date.now()) => Math.max(0, (l.pausiertSeit ?? jetzt) - l.start - l.pausiertMs)

export const pausiere = (l: AusdauerLauf, jetzt = Date.now()): AusdauerLauf => (l.pausiertSeit ? l : { ...l, pausiertSeit: jetzt })
export const weiter = (l: AusdauerLauf, jetzt = Date.now()): AusdauerLauf =>
  l.pausiertSeit ? { ...l, pausiertMs: l.pausiertMs + Math.max(0, jetzt - l.pausiertSeit), pausiertSeit: undefined } : l

export const naechste = (l: AusdauerLauf, jetzt = Date.now(), abMs = laufMs(l, jetzt)): AusdauerLauf =>
  l.phasen && l.phase < l.phasen.length ? { ...l, phase: l.phase + 1, phaseStartMs: abMs } : l

/** Schaltet abgelaufene Zeit-Abschnitte weiter, auch mehrere auf einmal. Strecken warten auf "Weiter". */
export function schalteWeiter(l: AusdauerLauf, jetzt = Date.now()): AusdauerLauf {
  let neu = l
  for (;;) {
    const p = neu.phasen?.[neu.phase]
    if (!p || p.menge.einheit !== 'zeit') return neu
    const ende = neu.phaseStartMs + p.menge.wert * 1000
    if (laufMs(neu, jetzt) < ende) return neu
    neu = naechste(neu, jetzt, ende)
  }
}

/** Strecke der geschafften Abschnitte in Metern, als Vorschlag beim Beenden. */
export const geschaffteMeter = (l: AusdauerLauf) =>
  (l.phasen ?? []).slice(0, l.phase).reduce((n, p) => n + (p.menge.einheit === 'strecke' ? p.menge.wert : 0), 0)

/** Speichert die Einheit. Hat Garmin sie schon geschickt, wird dieser Eintrag ergänzt statt verdoppelt. */
export async function speichereLauf(l: AusdauerLauf, werte: { km?: number; anstrengung?: number }) {
  const sek = Math.max(1, Math.round(laufMs(l) / 1000))
  const w: Workout = {
    id: `ausdauer:${neueId()}`,
    quelle: 'manuell',
    art: l.art,
    name: l.name,
    start: new Date(l.start).toISOString(),
    dauerMin: Math.max(1, Math.round(sek / 60)),
    dauerSek: sek,
    distanzKm: werte.km,
    anstrengung: werte.anstrengung,
    programm: l.programm,
  }
  await db.transaction('rw', db.workouts, db.einstellungen, async () => {
    await workoutOhneDoppel(w)
    await db.einstellungen.delete(LAUF_KEY)
  })
}

/** Legt ein Workout an oder ergänzt den Garmin-Eintrag derselben Einheit. Gibt true zurück, wenn es neu ist. */
export async function workoutOhneDoppel(w: Workout): Promise<boolean> {
  const garmin = (await db.workouts.where('art').equals(w.art).toArray()).filter((x) => x.garminId)
  const gleich = garmin.find((x) => x.garminId === w.garminId) ?? passendesWorkout({ art: w.art, start: w.start } as Parameters<typeof passendesWorkout>[0], garmin.map((x) => ({ ...x, garminId: undefined })))
  if (!gleich) {
    await db.workouts.put(w)
    return true
  }
  await db.workouts.update(gleich.id, {
    name: w.name ?? gleich.name,
    programm: w.programm ?? gleich.programm,
    anstrengung: gleich.anstrengung ?? w.anstrengung,
    distanzKm: gleich.distanzKm ?? w.distanzKm,
  })
  return false
}
