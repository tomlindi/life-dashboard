// Anordnung der Termine in Monat und Tag: Wochen, durchgehende Balken und nebeneinander liegende Termine.
// Rechnet nur (ohne Datenbank), siehe scripts/test-import.
import type { Termin } from '../../core/db'
import { tagPlus, tagVon, wocheVon } from '../../core/datum'
import { ganztaegigAm, letzterTag } from './mehrtaegig'

type T = Pick<Termin, 'id' | 'start' | 'ende' | 'ganztaegig'>
const zwei = (n: number) => String(n).padStart(2, '0')

export interface Monat {
  jahr: number
  monat: number // 0 bis 11
}
export const monatVon = (tag: string): Monat => ({ jahr: Number(tag.slice(0, 4)), monat: Number(tag.slice(5, 7)) - 1 })
export const monatPlus = ({ jahr, monat }: Monat, n: number): Monat => ({ jahr: jahr + Math.floor((monat + n) / 12), monat: (((monat + n) % 12) + 12) % 12 })
export const monatsId = (m: Monat) => `${m.jahr}-${zwei(m.monat + 1)}`

/** Wochen eines Monats, Montag zuerst. null = Tag gehört zu einem anderen Monat. */
export function wochenImMonat(m: Monat): (string | null)[][] {
  const vorne = (new Date(m.jahr, m.monat, 1).getDay() + 6) % 7
  const tage = new Date(m.jahr, m.monat + 1, 0).getDate()
  return Array.from({ length: Math.ceil((vorne + tage) / 7) }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => {
      const n = w * 7 + i - vorne + 1
      return n < 1 || n > tage ? null : `${monatsId(m)}-${zwei(n)}`
    }),
  )
}

/** Alle sieben Tage der Woche, in der ein Tag liegt. */
export const wocheMit = (tag: string) => Array.from({ length: 7 }, (_, i) => tagPlus(wocheVon(tag), i))

export interface Teil<X> {
  t: X
  von: number // erste Spalte (0 = Montag)
  breite: number // Anzahl Spalten
  spur: number
  balken: boolean // ganztägig oder über mehrere Tage
}

/**
 * Verteilt die Termine einer Woche auf Spuren (Zeilen unter dem Datum). Mehrtägige laufen als ein Balken durch und stehen oben.
 * Was nicht in `max` Spuren passt, zählt pro Tag in `mehr` ("+2"). Dann bleibt die letzte Spur dafür frei.
 */
export function spuren<X extends T>(woche: (string | null)[], termine: X[], max: number): { teile: Teil<X>[]; mehr: number[] } {
  const spalten = woche.map((d, i) => ({ d, i })).filter((x): x is { d: string; i: number } => x.d !== null)
  const [erster, letzter] = [spalten[0], spalten.at(-1)!]
  const alle = termine
    .map((t) => ({ t, a: tagVon(t.start), b: letzterTag(t) }))
    .filter((x) => x.a <= letzter.d && x.b >= erster.d)
    .map(({ t, a, b }) => {
      const von = spalten.find((s) => s.d >= a)!.i
      const bis = spalten.findLast((s) => s.d <= b)!.i
      return { t, von, breite: bis - von + 1, spur: 0, balken: !!t.ganztaegig || a !== b }
    })
    .sort((x, y) => Number(y.balken) - Number(x.balken) || (x.balken ? x.von - y.von || y.breite - x.breite : 0) || x.t.start.localeCompare(y.t.start))
  const belegt: boolean[][] = []
  for (const x of alle) {
    const frei = (s: number) => Array.from({ length: x.breite }, (_, i) => x.von + i).every((i) => !belegt[s]?.[i])
    while (!frei(x.spur)) x.spur++
    belegt[x.spur] ??= []
    for (let i = x.von; i < x.von + x.breite; i++) belegt[x.spur][i] = true
  }
  // Tage, an denen es zu voll ist: dort wird die letzte Spur zu "+n"
  const voll = woche.map((_, i) => belegt.slice(max).some((s) => s?.[i]))
  const versteckt = (x: Teil<X>) => x.spur >= max || (x.spur === max - 1 && voll.slice(x.von, x.von + x.breite).some(Boolean))
  const mehr = woche.map((_, i) => alle.filter((x) => versteckt(x) && x.von <= i && i < x.von + x.breite).length)
  return { teile: alle.filter((x) => !versteckt(x)), mehr }
}

export interface Block<X> {
  t: X
  von: number // Minuten seit Mitternacht
  bis: number
  spalte: number
  spalten: number
}
const KLEINSTE = 25 // Minuten: so hoch ist ein kurzer Termin mindestens

/** Termine eines Tages im Stundenraster: Was sich überschneidet, steht nebeneinander. Ganztägige fehlen. */
export function bloecke<X extends T>(tag: string, termine: X[]): Block<X>[] {
  const minuten = (iso: string) => new Date(iso).getHours() * 60 + new Date(iso).getMinutes()
  const liste = termine
    .filter((t) => tagVon(t.start) <= tag && tag <= letzterTag(t) && !ganztaegigAm(t, tag))
    .map((t) => {
      const von = tagVon(t.start) < tag ? 0 : minuten(t.start)
      const roh = letzterTag(t) > tag ? 1440 : t.ende && t.ende > t.start ? minuten(t.ende) || 1440 : von + (t.ende ? 0 : 60)
      return { t, von: Math.min(von, 1440 - KLEINSTE), bis: Math.min(1440, Math.max(roh, von + KLEINSTE)), spalte: 0, spalten: 1 }
    })
    .sort((a, b) => a.von - b.von || b.bis - a.bis)
  // Gruppen, die sich (auch über Ecken) berühren, teilen sich die Breite
  let gruppe: Block<X>[] = []
  let ende = -1
  const fertig = () => {
    const n = Math.max(0, ...gruppe.map((g) => g.spalte + 1))
    for (const g of gruppe) g.spalten = n
    gruppe = []
  }
  for (const b of liste) {
    if (b.von >= ende) fertig()
    while (gruppe.some((g) => g.spalte === b.spalte && g.bis > b.von)) b.spalte++
    gruppe.push(b)
    ende = Math.max(gruppe.length === 1 ? -1 : ende, b.bis)
  }
  fertig()
  return liste
}
