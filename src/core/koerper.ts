// Auswertungen für den Bereich "Körper". Rechnet nur (ohne Datenbank), siehe scripts/test-import.
import { tagPlus } from './datum'
import { mittel } from './format'

type Tage = Map<string, number>

export interface PulsLage {
  tag: string
  wert: number
  schnitt: number | null // Schnitt der 28 Tage davor, null = weniger als 7 Werte
  abweichung: number | null // gerundet, minus = niedriger als sonst
}

/** Neuester Ruhepuls (höchstens 3 Tage alt) gegen den eigenen Schnitt der 28 Tage davor. */
export function ruhepulsLage(werte: Tage, heute: string): PulsLage | null {
  const tag = [0, 1, 2, 3].map((i) => tagPlus(heute, -i)).find((t) => werte.has(t))
  if (!tag) return null
  const davor = Array.from({ length: 28 }, (_, i) => werte.get(tagPlus(tag, -(i + 1)))).filter((w): w is number => w !== undefined)
  const wert = Math.round(werte.get(tag)!)
  const schnitt = davor.length >= 7 ? Math.round(mittel(davor)!) : null
  return { tag, wert, schnitt, abweichung: schnitt === null ? null : wert - schnitt }
}

export interface Einfluss {
  frage: string
  gruppen: [{ name: string; wert: number; tage: number }, { name: string; wert: number; tage: number }]
}

/** So viele Tage braucht jede Seite eines Vergleichs, sonst ist es Zufall. */
export const EINFLUSS_MIN = 7

/**
 * Wie hängt die HRV (oder der Ruhepuls) der Nacht mit Schlaf und Training zusammen?
 *  Schlaf: das längste Drittel deiner Nächte gegen das kürzeste.
 *  Training: Nächte nach dem härtesten Drittel deiner Trainingstage gegen Nächte nach Tagen ohne Training.
 * Nur Zusammenhänge, keine Ursachen. Vergleiche mit zu wenigen Tagen fehlen.
 */
export function einfluesse(werte: Tage, schlafStunden: Tage, training: Tage): Einfluss[] {
  const aus: Einfluss[] = []
  const vergleiche = (frage: string, a: { name: string; tage: string[] }, b: { name: string; tage: string[] }) => {
    if (a.tage.length < EINFLUSS_MIN || b.tage.length < EINFLUSS_MIN) return
    const seite = (x: typeof a) => ({ name: x.name, wert: Math.round(mittel(x.tage.map((t) => werte.get(t)!))!), tage: x.tage.length })
    aus.push({ frage, gruppen: [seite(a), seite(b)] })
  }
  const text = (h: number) => `${(Math.round(h * 2) / 2).toLocaleString('de-DE')} h`

  const naechte = [...werte.keys()].filter((t) => (schlafStunden.get(t) ?? 0) > 0).sort((x, y) => schlafStunden.get(x)! - schlafStunden.get(y)!)
  const drittel = Math.floor(naechte.length / 3)
  if (drittel > 0) {
    const [kurz, lang] = [naechte.slice(0, drittel), naechte.slice(-drittel)]
    const schnitt = (l: string[]) => mittel(l.map((t) => schlafStunden.get(t)!))!
    vergleiche('Schlaf', { name: `lange Nacht (Ø ${text(schnitt(lang))})`, tage: lang }, { name: `kurze Nacht (Ø ${text(schnitt(kurz))})`, tage: kurz })
  }

  // Erst ab dem ersten bekannten Training zählt ein Tag ohne Eintrag als Pausentag
  const erstes = [...training.keys()].sort()[0]
  if (erstes) {
    const gestern = (t: string) => training.get(tagPlus(t, -1)) ?? 0
    const relevant = [...werte.keys()].filter((t) => tagPlus(t, -1) >= erstes)
    const mitTraining = relevant.filter((t) => gestern(t) > 0).sort((x, y) => gestern(y) - gestern(x))
    vergleiche(
      'Training am Vortag',
      { name: 'Pausentag', tage: relevant.filter((t) => gestern(t) === 0) },
      { name: 'hartes Training', tage: mitTraining.slice(0, Math.ceil(mitTraining.length / 3)) },
    )
  }
  return aus
}

/** Minuten in Zone 1 bis 5 aller Workouts (nur die mit Zonen von der Uhr). */
export function zonenSumme(workouts: { zonenMin?: number[] }[]): number[] {
  return [0, 1, 2, 3, 4].map((z) => Math.round(workouts.reduce((s, w) => s + (w.zonenMin?.[z] ?? 0), 0)))
}

/** Tageswerte zu Wochenschnitten (Montag als Datum), für lange Zeiträume. */
export function wochenSchnitte(werte: { datum: string; wert: number }[], wocheVon: (tag: string) => string): { datum: string; wert: number }[] {
  const wochen = new Map<string, number[]>()
  for (const w of werte) wochen.set(wocheVon(w.datum), [...(wochen.get(wocheVon(w.datum)) ?? []), w.wert])
  return [...wochen].map(([datum, l]) => ({ datum, wert: Math.round(mittel(l)! * 10) / 10 })).sort((a, b) => a.datum.localeCompare(b.datum))
}
