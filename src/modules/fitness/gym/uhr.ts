// GYM AUF DER UHR: schickt deine Pläne an die Gym-App auf der Garmin (Ordner uhr/) und holt fertige Trainings ab.
// Der Weg läuft über den Life-Worker (worker/src/uhr.js). Kurze Feldnamen, weil alles über Bluetooth zur Uhr geht.
// „Kein Wert“ ist −1.
import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { db, holeEinstellung, type EinheitUebung, type GymEinheit, type GymPlan, type Messung, type Programm, type Satz, type Uebung, type Workout } from '../../../core/db'
import { neueId } from '../../../core/datum'
import { DienstFehler, dienst, frageDienst } from '../../../core/dienst'
import { WOCHENTAGE, gymPlanFuerWoche, laeuftProgramm, programmWoche, wochenTage } from '../programme'
import { UHR_HEUTE, ausdauerPaket, type UhrHeute } from '../ausdauerUhr'
import { baueUebung, leseBereich, schlageBewertungVor } from './daten'

type UhrMessung = 'reps' | 'time' | 'distance'
const ZUR_UHR = { wdh: 'reps', zeit: 'time', strecke: 'distance' } as const
const VON_UHR: Record<string, Messung | undefined> = { time: 'zeit', distance: 'strecke' }

/** [kg, Wiederholungen/Sekunden/Meter, 1 = Aufwärmsatz] */
type UhrSatz = [number, number, 0 | 1]

export interface UhrEinheit {
  k: string // "p:Plan" oder "g:Programm:Woche:Tag"
  t: string // Titel
  d?: string // Datum, nur bei Programmtagen
  h?: string // Kurztext für die Liste, z. B. "Mi · Woche 3"
  u: { i: string; n: string; m: UhrMessung; z: [saetze: number, von: number, bis: number, pause: number]; s: UhrSatz[] }[]
}

const MAX_EINHEITEN = 16
const MAX_UEBUNGEN = 16

/** Nur Zeichen, die die Schrift auf der Uhr kennt. */
const sauber = (s: string, max: number) =>
  s.replace(/[–—−]/g, '-').replace(/[^A-Za-z0-9äöüÄÖÜß .,:+/()&·-]/g, '').replace(/\s+/g, ' ').trim().slice(0, max)

interface Daten {
  uebungen: Uebung[]
  plaene: GymPlan[]
  programme: Programm[]
  einheiten: GymEinheit[]
  workouts: Workout[]
}

function packe(k: string, plan: GymPlan, d: Daten): UhrEinheit {
  return {
    k,
    t: sauber(plan.name, 40) || 'Training',
    u: plan.uebungen.slice(0, MAX_UEBUNGEN).map((p) => {
      const uebung = d.uebungen.find((u) => u.id === p.uebungId)
      // Dieselbe Vorbefüllung wie beim Start am Handy
      const e = baueUebung(d.einheiten, uebung ?? { id: p.uebungId }, { ...p, ziel: p.wdh })
      const bereich = leseBereich(p.wdh) ?? { von: 8, bis: 12 }
      return {
        i: p.uebungId,
        n: sauber(uebung?.name ?? 'Übung', 48) || 'Übung',
        m: ZUR_UHR[e.messung ?? 'wdh'],
        z: [p.saetze, bereich.von, bereich.bis, p.pauseSek],
        s: e.saetze.map((s): UhrSatz => [s.kg ?? -1, s.wdh ?? -1, s.typ === 'aufwaermen' ? 1 : 0]),
      }
    }),
  }
}

/** Alles, was auf der Uhr startbar ist: offene Programmtage dieser Woche, danach die sichtbaren Pläne. */
export function uhrPaket(d: Daten, montag?: string, heuteTag?: string): UhrEinheit[] {
  const tage = d.programme.flatMap((p) => {
    const woche = programmWoche(p, montag)
    if (!laeuftProgramm(p, woche)) return []
    return wochenTage(p, woche, d.einheiten, d.workouts, heuteTag)
      .filter((t) => t.stand !== 'erledigt')
      .flatMap((t) => {
        const plan = d.plaene.find((x) => x.id === t.planId) // Ausdauer-Pläne stehen woanders und fallen hier raus
        return plan?.uebungen.length ? [{ ...packe(`g:${p.id}:${woche}:${t.tag}`, gymPlanFuerWoche(plan, p, woche), d), d: t.datum, h: `${WOCHENTAGE[t.tag]} · Woche ${woche}` }] : []
      })
  })
  tage.sort((a, b) => a.d.localeCompare(b.d))
  const plaene = d.plaene.filter((p) => !p.ausgeblendet && p.uebungen.length).sort((a, b) => a.sortierung - b.sortierung)
  return [...tage, ...plaene.map((p) => packe(`p:${p.id}`, p, d))].slice(0, MAX_EINHEITEN)
}

type Roh = Record<string, unknown>
const istObjekt = (o: unknown): o is Roh => typeof o === 'object' && o !== null && !Array.isArray(o)
const wert = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.round(x * 100) / 100 : undefined)

/** Fertiges Training von der Uhr -> Gym-Einheit. Null, wenn nichts Brauchbares drin ist. */
export function einheitVonUhr(roh: unknown, programme: Programm[]): GymEinheit | null {
  if (!istObjekt(roh) || typeof roh.id !== 'string' || !Array.isArray(roh.u)) return null
  const [start, ende] = [wert(roh.s), wert(roh.e)]
  if (!start || !ende || ende < start) return null
  const uebungen = roh.u.flatMap((u): EinheitUebung[] => {
    if (!istObjekt(u) || typeof u.i !== 'string' || !Array.isArray(u.s)) return []
    // Ohne Gewicht = Körpergewicht (0 kg), genau wie beim Abhaken am Handy
    const saetze = u.s.flatMap((s): Satz[] => (Array.isArray(s) ? [{ id: neueId(), kg: wert(s[0]) ?? 0, wdh: wert(s[1]), typ: s[2] === 1 ? 'aufwaermen' : 'normal', erledigt: true }] : []))
    if (!saetze.length) return []
    const [, von, bis, pause] = Array.isArray(u.z) ? u.z.map(wert) : []
    return [{ id: neueId(), uebungId: u.i, messung: VON_UHR[String(u.m)], pauseSek: pause ?? 120, ziel: von && bis ? (von === bis ? `${von}` : `${von}-${bis}`) : undefined, saetze }]
  })
  if (!uebungen.length) return null
  const [art, id, woche, tag] = String(roh.k ?? '').split(':')
  const programm = art === 'g' ? programme.find((p) => p.id === id) : undefined
  const e: GymEinheit = {
    id: `uhr-${roh.id}`,
    name: typeof roh.t === 'string' && roh.t ? roh.t : 'Training',
    planId: art === 'p' ? id : programm?.tage.find((t) => t.tag === Number(tag))?.planId,
    start: new Date(start * 1000).toISOString(),
    ende: new Date(ende * 1000).toISOString(),
    uebungen,
    programm: programm && { id: programm.id, woche: Number(woche), tag: Number(tag) },
  }
  return { ...e, bewertung: schlageBewertungVor(e) }
}

/** Puls des ganzen Trainings, "h": [Durchschnitt, höchster], "hz": Sekunden in Zone 1 bis 5. Ältere Uhr-Versionen schicken ihn nicht. */
function pulsVonUhr(roh: unknown): Pick<Workout, 'pulsSchnitt' | 'pulsMax' | 'zonenMin'> {
  const [schnitt, max] = istObjekt(roh) && Array.isArray(roh.h) ? roh.h.map(wert) : []
  if (!schnitt || !max) return {}
  const zonen = istObjekt(roh) && Array.isArray(roh.hz) ? roh.hz.map((s) => Math.round((wert(s) ?? 0) / 6) / 10) : []
  return { pulsSchnitt: schnitt, pulsMax: max, ...(zonen.length === 5 && zonen.some((m) => m > 0) ? { zonenMin: zonen } : {}) }
}

/** Speichert Trainings von der Uhr samt Eintrag in der Workout-Liste. Schon bekannte werden übersprungen. */
export async function speichereVonUhr(trainings: unknown[]): Promise<number> {
  let neu = 0
  await db.transaction('rw', db.gymEinheiten, db.workouts, db.programme, async () => {
    const programme = await db.programme.toArray()
    for (const roh of trainings) {
      const e = einheitVonUhr(roh, programme)
      if (!e || (await db.gymEinheiten.get(e.id))) continue
      await db.gymEinheiten.add(e)
      await db.workouts.put({ id: `gym:${e.id}`, quelle: 'manuell', art: 'Gym', start: e.start, dauerMin: Math.max(1, Math.round((Date.parse(e.ende!) - Date.parse(e.start)) / 60000)), ...pulsVonUhr(roh) })
      neu++
    }
  })
  return neu
}

// ---------- Verbindung (nur auf diesem Gerät) ----------

export interface UhrStand {
  letzter?: number
  fehler?: string
}

const SPEICHER = 'gymUhr'
const GEAENDERT = 'uhr-geaendert'

/** Stand des Abgleichs, null = ausgeschaltet. */
export function uhrStand(): UhrStand | null {
  try {
    return JSON.parse(localStorage.getItem(SPEICHER) ?? 'null') as UhrStand | null
  } catch {
    return null
  }
}

export function setzeUhrStand(s: UhrStand | null) {
  try {
    if (s) localStorage.setItem(SPEICHER, JSON.stringify(s))
    else localStorage.removeItem(SPEICHER)
  } catch {
    // Speicher blockiert (privater Modus)
  }
  window.dispatchEvent(new Event(GEAENDERT))
}

export function useUhrStand(): UhrStand | null {
  const [s, setS] = useState(uhrStand)
  useEffect(() => {
    const neu = () => setS(uhrStand())
    window.addEventListener(GEAENDERT, neu)
    return () => window.removeEventListener(GEAENDERT, neu)
  }, [])
  return s
}

const ZEICHEN = 'abcdefghijkmnpqrstuvwxyz23456789'
/** Eigener Code für die Uhr, aus dem Zugangscode berechnet (genauso im Worker). Er öffnet nur die Gym-Daten, nicht den Kalender. */
export async function uhrCode(code: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`life-uhr:${code}`)))
  return [...h.slice(0, 16)].map((b) => ZEICHEN[b & 31]).join('')
}

let laeuft: Promise<number> | null = null

/** Holt fertige Trainings, speichert sie und schickt danach die aktuellen Pläne. Gibt die Zahl neuer Trainings zurück. */
export function uhrAbgleich(): Promise<number> {
  laeuft ??= (async () => {
    try {
      const { trainings } = await frageDienst<{ trainings: unknown[] }>('/uhr/trainings')
      const neu = await speichereVonUhr(trainings)
      // Erst nach dem Speichern beim Worker löschen
      const ids = trainings.flatMap((t) => (istObjekt(t) && typeof t.id === 'string' ? [t.id] : []))
      if (ids.length) await frageDienst('/uhr/weg', { ids })
      const [uebungen, plaene, programme, einheiten, workouts] = await Promise.all([db.uebungen.toArray(), db.gymPlaene.toArray(), db.programme.toArray(), db.gymEinheiten.toArray(), db.workouts.toArray()])
      await frageDienst('/uhr/plaene', { einheiten: uhrPaket({ uebungen, plaene, programme, einheiten, workouts }) })
      const [ausdauer, gewaehlt] = await Promise.all([db.ausdauerPlaene.toArray(), holeEinstellung<UhrHeute | null>(UHR_HEUTE, null)])
      // Ein alter Worker kennt nur die Gym-Pläne. Die sind dann trotzdem schon auf der Uhr.
      const fehler = await frageDienst('/uhr/ausdauer-setzen', { plaene: ausdauerPaket({ plaene: ausdauer, programme, einheiten, workouts, gewaehlt }) }).then(
        () => undefined,
        (e) => {
          if (e instanceof DienstFehler && e.code === 'anfrage') return 'Gym klappt. Für Ausdauer-Pläne muss dein Life-Worker einmal aktualisiert werden.'
          throw e
        },
      )
      if (uhrStand()) setzeUhrStand({ letzter: Date.now(), fehler })
      return neu
    } catch (e) {
      const text = e instanceof DienstFehler && e.code === 'anfrage' ? 'Dein Life-Worker kennt die Uhr noch nicht. Er muss einmal aktualisiert werden.' : (e as Error).message
      if (uhrStand()) setzeUhrStand({ ...uhrStand(), fehler: text })
      throw new Error(text)
    }
  })().finally(() => {
    laeuft = null
  })
  return laeuft
}

/** Leise im Hintergrund, wenn eingeschaltet. Fehler stehen in den Einstellungen. */
export function uhrAutoAbgleich() {
  if (uhrStand() && dienst() && navigator.onLine) uhrAbgleich().catch(() => {})
}

/** Schickt Änderungen an Plänen, Programmen und beendeten Trainings kurz danach an die Uhr. Gibt die Funktion zum Beenden zurück. */
export function beobachteFuerUhr(): () => void {
  let warte: number | undefined
  let erste = true
  const abo = liveQuery(async () => {
    const [plaene, programme, fertig, ausdauer, gewaehlt] = await Promise.all([
      db.gymPlaene.toArray(),
      db.programme.toArray(),
      db.gymEinheiten.filter((e) => !!e.ende).count(),
      db.ausdauerPlaene.toArray(),
      db.einstellungen.get(UHR_HEUTE),
    ])
    return JSON.stringify([plaene, programme, fertig, ausdauer, gewaehlt])
  })
  let vorher = ''
  const s = abo.subscribe({
    next: (stand) => {
      if (stand === vorher) return
      vorher = stand
      if (erste) {
        erste = false // beim Öffnen gleicht App.tsx schon ab
        return
      }
      window.clearTimeout(warte)
      warte = window.setTimeout(uhrAutoAbgleich, 3000)
    },
    error: () => {},
  })
  return () => {
    window.clearTimeout(warte)
    s.unsubscribe()
  }
}
