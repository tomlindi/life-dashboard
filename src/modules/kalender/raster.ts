// Anordnung der Termine in Monat und Tag: Wochen, durchgehende Balken und nebeneinander liegende Termine.
// Rechnet nur (ohne Datenbank), siehe scripts/test-import.
import type { Termin } from '../../core/db'
import { tagPlus, tagVon, wocheVon } from '../../core/datum'
import { ganztaegigAm, letzterTag, liegtAm } from './mehrtaegig'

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

/** Kalenderwoche nach ISO 8601, wie in Deutschland üblich: Woche 1 ist die mit dem ersten Donnerstag im Jahr. */
export function kalenderWoche(tag: string): number {
  const donnerstag = tagPlus(wocheVon(tag), 3)
  const tage = (Date.parse(donnerstag) - Date.parse(`${donnerstag.slice(0, 4)}-01-01`)) / 86_400_000
  return Math.floor(tage / 7) + 1
}

/** Alle sieben Tage der Woche, in der ein Tag liegt. */
export const wocheMit = (tag: string) => Array.from({ length: 7 }, (_, i) => tagPlus(wocheVon(tag), i))

export interface Teil<X> {
  t: X
  von: number // erste Spalte (0 = Montag)
  breite: number // Anzahl Spalten
  spur: number
  balken: boolean // ganztägig oder über mehrere Tage
  davor: boolean // geht schon vor dieser Zeile los
  danach: boolean // geht nach dieser Zeile weiter
}

/**
 * Verteilt die Termine einer Woche auf Spuren (Zeilen unter dem Datum). Lange laufen als ein Balken durch und stehen oben,
 * dann ganztägige, dann nach Uhrzeit.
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
      return { t, von, breite: bis - von + 1, spur: 0, balken: !!t.ganztaegig || a !== b, davor: a < erster.d, danach: b > letzter.d }
    })
    .sort((x, y) => Number(y.balken) - Number(x.balken) || y.breite - x.breite || Number(!!y.t.ganztaegig) - Number(!!x.t.ganztaegig) || x.t.start.localeCompare(y.t.start))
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

/** Termine eines Tages in der Reihenfolge der kleinen Farbstreifen: ganztägige und mehrtägige zuerst, sonst nach Beginn. */
export function amTag<X extends T>(tag: string, termine: X[]): X[] {
  const oben = (t: X) => Number(!!t.ganztaegig || tagVon(t.start) !== letzterTag(t))
  return termine.filter((t) => liegtAm(t, tag)).sort((a, b) => oben(b) - oben(a) || a.start.localeCompare(b.start))
}

/** Maße der Ansicht "Details" in px */
export const DETAIL = { chip: 17, block: 43, luecke: 3, proTag: 7, spuren: 4 }

/**
 * Ansicht "Details": oben die Balken, darunter in jeder Spalte die Termine mit Uhrzeit, ohne Lücken.
 * `hoehe` gilt für die ganze Woche. Was über `proTag` hinausgeht, zählt in `mehr`.
 */
export function detailWoche<X extends T>(woche: (string | null)[], termine: X[]) {
  const einzeln = (t: X) => !t.ganztaegig && tagVon(t.start) === letzterTag(t)
  const { teile, mehr } = spuren(woche, termine.filter((t) => !einzeln(t)), DETAIL.spuren)
  const kaesten: { t: X; spalte: number; oben: number }[] = []
  const rest: { spalte: number; n: number; oben: number }[] = []
  let hoehe = 0
  woche.forEach((tag, spalte) => {
    if (!tag) return
    const belegt = Math.max(0, ...teile.filter((x) => x.von <= spalte && spalte < x.von + x.breite).map((x) => x.spur + 1))
    let y = belegt * (DETAIL.chip + DETAIL.luecke)
    const liste = termine.filter((t) => einzeln(t) && tagVon(t.start) === tag).sort((a, b) => a.start.localeCompare(b.start))
    const platz = DETAIL.proTag - belegt
    for (const t of liste.slice(0, platz)) {
      kaesten.push({ t, spalte, oben: y })
      y += DETAIL.block + DETAIL.luecke
    }
    const n = mehr[spalte] + Math.max(0, liste.length - platz)
    if (n) {
      rest.push({ spalte, n, oben: y })
      y += 14
    }
    hoehe = Math.max(hoehe, y)
  })
  return { balken: teile, kaesten, rest, hoehe }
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
