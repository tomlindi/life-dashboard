// Fortschritt: Bestwerte, Gesamtkraft und Wochenvergleich. Reine Funktionen ohne Anzeige.
// Aufwärmsätze zählen nirgends mit. Zeit- und Strecken-Übungen werten die längste Zeit bzw. Strecke.
import type { GymEinheit, Messung, Satz } from '../../core/db'
import { tagPlus, tagVon, wocheVon } from '../../core/datum'
import { e1rm, volumen, zaehlt } from './gym/daten'

/** Wert eines Satzes: geschätztes Maximum, ohne Gewicht die Wiederholungen, sonst Sekunden bzw. Meter. */
export const satzWert = (s: Pick<Satz, 'kg' | 'wdh'>, messung?: Messung) => (messung || !s.kg ? (s.wdh ?? 0) : e1rm(s.kg, s.wdh ?? 0))

/** Ist Satz a besser als b? Mit Gewicht schlägt Körpergewicht (Klimmzüge mit +5 kg gegen ohne). */
export function besser(a: Satz, b: Satz, messung?: Messung): boolean {
  const ga = !messung && !!a.kg
  const gb = !messung && !!b.kg
  return ga !== gb ? ga : satzWert(a, messung) > satzWert(b, messung) + 0.001
}

const besterVon = (saetze: Satz[], messung?: Messung) => saetze.reduce((a, b) => (besser(b, a, messung) ? b : a))

export interface Sitzung {
  einheitId: string
  start: string
  messung?: Messung
  saetze: Satz[]
  bester: Satz
}

/** Alle beendeten Trainings mit dieser Übung, ältestes zuerst. */
export function sitzungen(einheiten: GymEinheit[], uebungId: string, vor?: string): Sitzung[] {
  return einheiten
    .filter((e) => e.ende && (!vor || e.start < vor))
    .sort((a, b) => a.start.localeCompare(b.start))
    .flatMap((e) => {
      const eintraege = e.uebungen.filter((u) => u.uebungId === uebungId)
      const saetze = eintraege.flatMap((u) => u.saetze.filter(zaehlt))
      const messung = eintraege[0]?.messung
      return saetze.length ? [{ einheitId: e.id, start: e.start, messung, saetze, bester: besterVon(saetze, messung) }] : []
    })
}

export const besteSitzung = (liste: Sitzung[]): Sitzung | undefined =>
  liste.reduce<Sitzung | undefined>((b, s) => (!b || besser(s.bester, b.bester, s.messung) ? s : b), undefined)

/** Punkte fürs Diagramm. Kam je Gewicht dazu, zählen nur Trainings mit Gewicht, sonst springt die Kurve. */
export function verlaufPunkte(liste: Sitzung[]) {
  const mitGewicht = liste.some((s) => !s.messung && s.bester.kg)
  return liste
    .filter((s) => !mitGewicht || s.bester.kg)
    .map((s) => ({ start: s.start, wert: Math.round(satzWert(s.bester, s.messung) * 10) / 10 }))
}

/** Neue Bestwerte eines Trainings. Das erste Mal mit einer Übung zählt nicht als Bestwert. */
export function neueBestwerte(einheit: GymEinheit, alle: GymEinheit[]) {
  const ids = [...new Set(einheit.uebungen.map((u) => u.uebungId))]
  return ids.flatMap((uebungId) => {
    const vorher = besteSitzung(sitzungen(alle, uebungId, einheit.start))
    const heute = sitzungen([{ ...einheit, ende: einheit.ende ?? einheit.start }], uebungId)[0]
    return vorher && heute && besser(heute.bester, vorher.bester, heute.messung) ? [{ uebungId, satz: heute.bester, messung: heute.messung }] : []
  })
}

/**
 * Gesamtkraft in Prozent: Jede Übung wird mit ihrem allerersten Training verglichen, der Durchschnitt ist der Index.
 * Neue Übungen starten bei 0 %. Zeit, Strecke und Körpergewicht zählen nicht mit.
 */
export function kraftIndex(einheiten: GymEinheit[]): { start: string; wert: number }[] {
  const erste = new Map<string, number>()
  const aktuell = new Map<string, number>()
  const punkte: { start: string; wert: number }[] = []
  for (const e of einheiten.filter((x) => x.ende).sort((a, b) => a.start.localeCompare(b.start))) {
    const hier = new Map<string, number>()
    for (const u of e.uebungen) {
      if (u.messung) continue
      for (const s of u.saetze) if (zaehlt(s) && s.kg) hier.set(u.uebungId, Math.max(hier.get(u.uebungId) ?? 0, e1rm(s.kg, s.wdh!)))
    }
    if (!hier.size) continue
    for (const [id, wert] of hier) {
      if (!erste.has(id)) erste.set(id, wert)
      aktuell.set(id, wert)
    }
    let summe = 0
    for (const [id, basis] of erste) summe += (aktuell.get(id)! / basis - 1) * 100
    punkte.push({ start: e.start, wert: Math.round((summe / erste.size) * 10) / 10 })
  }
  return punkte
}

/** Arbeitssätze und Volumen (kg) der Woche ab Montag `woche`. */
export function gymWoche(einheiten: GymEinheit[], woche: string) {
  const liste = einheiten.filter((e) => e.ende && wocheVon(tagVon(e.start)) === woche)
  return {
    saetze: liste.reduce((n, e) => n + arbeitssaetze(e), 0),
    volumen: liste.reduce((n, e) => n + volumen(e), 0),
  }
}
export const vorwoche = (woche: string) => tagPlus(woche, -7)

export const arbeitssaetze = (e: GymEinheit) => e.uebungen.reduce((n, u) => n + u.saetze.filter((s) => s.erledigt && s.typ !== 'aufwaermen').length, 0)
