// AUSDAUER AUF DER UHR: verpackt Ausdauer-Pläne für die Trainingsseiten auf der Garmin (Ordner uhr-training/).
// Auf die Uhr kommen Programmtage dieser Woche und Pläne, die du für heute ausgewählt hast.
import type { AusdauerPlan, Menge, Programm, Workout, GymEinheit } from '../../core/db'
import { heute } from '../../core/datum'
import { ausdauerPlanFuerWoche, laeuftProgramm, programmWoche, wochenTage } from './programme'

/** Sportarten mit eigener Trainingsseite, Zahlen wie bei Garmin. */
export const UHR_SPORT: Record<string, number | undefined> = { Laufen: 1, Rad: 2, Schwimmen: 5 }

/** Einstellung: für heute auf die Uhr gelegte Pläne. Gilt nur an diesem Datum. */
export const UHR_HEUTE = 'uhrHeute'
export interface UhrHeute {
  datum: string
  ids: string[]
}

/** [Wert, 0 = Sekunden | 1 = Meter] */
type UhrMenge = [number, 0 | 1]
/** [Name, Menge, Wiederholungen, Pause oder null, Pausenname] */
type UhrAbschnitt = [string, UhrMenge, number, UhrMenge | null, string]

export interface UhrAusdauer {
  d: string // Datum, an dem der Plan dran ist
  a: number // Sportart
  t: string // Titel
  p: UhrAbschnitt[]
}

const MAX_PLAENE = 8
const MAX_ABSCHNITTE = 14

/** Nur Zeichen, die die Schrift auf der Uhr kennt. */
const sauber = (s: string, max: number) =>
  s.replace(/[–—−]/g, '-').replace(/×/g, 'x').replace(/[^A-Za-z0-9äöüÄÖÜß .,:+/()&·-]/g, '').replace(/\s+/g, ' ').trim().slice(0, max)

const menge = (m: Menge): UhrMenge => [Math.round(m.wert), m.einheit === 'zeit' ? 0 : 1]

function packe(plan: AusdauerPlan, d: string): UhrAusdauer[] {
  const a = UHR_SPORT[plan.art]
  if (!a || !plan.abschnitte.length) return []
  return [
    {
      d,
      a,
      t: sauber(plan.name, 24) || 'Training',
      p: plan.abschnitte.slice(0, MAX_ABSCHNITTE).map((x): UhrAbschnitt => {
        const wdh = Math.max(1, x.wdh ?? 1)
        return [sauber(x.name, 20) || 'Abschnitt', menge(x.menge), wdh, wdh > 1 && x.pause ? menge(x.pause) : null, sauber(x.pauseName ?? '', 16) || 'Pause']
      }),
    },
  ]
}

interface Daten {
  plaene: AusdauerPlan[]
  programme: Programm[]
  einheiten: GymEinheit[]
  workouts: Workout[]
  gewaehlt?: UhrHeute | null
}

/** Heute ausgewählte Pläne zuerst (sie gewinnen auf der Uhr), dann offene Programmtage ab heute. */
export function ausdauerPaket(d: Daten, montag?: string, h = heute()): UhrAusdauer[] {
  const plan = (id: string) => d.plaene.find((p) => p.id === id)
  const wahl = d.gewaehlt?.datum === h ? d.gewaehlt.ids.flatMap((id) => (plan(id) ? packe(plan(id)!, h) : [])) : []
  const tage = d.programme.flatMap((p) => {
    const woche = programmWoche(p, montag)
    if (!laeuftProgramm(p, woche)) return []
    return wochenTage(p, woche, d.einheiten, d.workouts, h)
      .filter((t) => t.stand === 'heute' || t.stand === 'kommt')
      .flatMap((t) => (plan(t.planId) ? packe(ausdauerPlanFuerWoche(plan(t.planId)!, p, woche), t.datum) : []))
  })
  tage.sort((a, b) => a.d.localeCompare(b.d))
  return [...wahl, ...tage].slice(0, MAX_PLAENE)
}

/** Plan für heute auf die Uhr legen oder wieder herunternehmen. Pro Sportart gilt immer nur einer. */
export function schalteHeute(plaene: AusdauerPlan[], id: string, alt: UhrHeute | null, h = heute()): UhrHeute {
  const ids = alt?.datum === h ? alt.ids : []
  if (ids.includes(id)) return { datum: h, ids: ids.filter((x) => x !== id) }
  const art = plaene.find((p) => p.id === id)?.art
  return { datum: h, ids: [...ids.filter((x) => plaene.find((p) => p.id === x)?.art !== art), id] }
}
