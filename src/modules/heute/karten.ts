// Welche Karten auf "Heute" stehen und in welcher Reihenfolge (Einstellungen → Heute anpassen).
// Gespeichert als Einstellung "heuteKarten": Liste von { id, an } in der gewählten Reihenfolge.
// Neue Karten (z. B. nach einem Update) kommen automatisch eingeschaltet (außer ANFANGS_AUS) ans Ende (die aus OBEN an den Anfang).
import { useEinstellung } from '../../core/einstellungen'

export const HEUTE_KARTEN = [
  { id: 'ringe', name: 'Dein Tag', info: 'Ringe für Erholung, Schlaf und Belastung' },
  { id: 'garminwerte', name: 'Garmin-Werte', info: 'jeder Wert von der Uhr einzeln' },
  { id: 'morgen', name: 'Morgenbericht', info: 'Schlaf, Erholung, Termine, Aufgaben und ein Tipp' },
  { id: 'timer', name: 'Laufende Timer', info: 'Hobby-Timer (und Fokus, wenn die Kacheln aus sind)' },
  { id: 'health', name: 'Schritte, Schlaf, Wasser, Fokus', info: 'vier Kacheln mit Ringen' },
  { id: 'erholung', name: 'Erholung', info: 'aus Schlaf, Ruhepuls und Training' },
  { id: 'aktivitaet', name: 'Aktivität', info: 'Schritte pro Tag als Balken (Woche, 1M, 3M, 1J)' },
  { id: 'widgets', name: 'Heute im Kalender' },
  { id: 'aufgaben', name: 'Aufgaben heute' },
  { id: 'klausur', name: 'Nächste Klausur', info: 'mit Lernzeit, Schnitt und Abi-Prognose' },
  { id: 'habits', name: 'Gewohnheiten', info: 'Wochenraster zum Abhaken' },
  { id: 'knie', name: 'Knie-Reha', info: 'Tag nach der OP und Übungen von heute' },
  { id: 'puls', name: 'Puls', info: 'Ruhepuls aus Apple Health, z. B. von der Garmin-Uhr' },
  { id: 'hinweise', name: 'Hinweise', info: 'Geburtstage und Backup-Erinnerung' },
  { id: 'schnell', name: 'Schnell-Eintrag' },
  { id: 'rueckblick', name: 'Wochenrückblick' },
  { id: 'bereiche', name: 'Bereiche' },
] as const

export type KartenId = (typeof HEUTE_KARTEN)[number]['id']
export interface KartenWahl {
  id: KartenId
  an: boolean
}

/** Anfangs aus, weil es sie schon woanders gibt: Erholung (Ring in „Dein Tag“ und Morgenbericht), Bereiche (unter „Mehr“). */
const ANFANGS_AUS: KartenId[] = ['erholung', 'bereiche']

const STANDARD: KartenWahl[] = HEUTE_KARTEN.map((k) => ({ id: k.id, an: !ANFANGS_AUS.includes(k.id) }))

/** Die Standard-Reihenfolge bis Version 1.10. Wer sie nie verändert hat, bekommt automatisch die neue. */
const ALTE_REIHENFOLGE = ['timer', 'widgets', 'health', 'klausur', 'knie', 'aufgaben', 'hinweise', 'aktivitaet', 'habits', 'schnell', 'rueckblick', 'bereiche']

/** Neue Karten, die auch bei eigener Reihenfolge oben einsteigen. */
const OBEN: KartenId[] = ['ringe', 'garminwerte']

/** Die Standard-Reihenfolge vor Ringen und Garmin-Werten (bis 1.14) und davor vor dem Morgenbericht. Wer noch diese hat, bekommt die neue. */
const VOR_RINGEN = STANDARD.map((k) => k.id).filter((id) => !OBEN.includes(id))
const VOR_MORGENBERICHT = VOR_RINGEN.filter((id) => id !== 'morgen')

/**
 * Breite einer Karte im 12-spaltigen Raster von Heute:
 * Handy eine Spalte, Tablet (ab 768 px) zwei, PC (ab 1280 px) drei. Die kleinen Kacheln: 2 / 2 / 4 nebeneinander.
 */
export const SPANNE = {
  voll: 'col-span-12',
  breit: 'col-span-12 xl:col-span-8',
  halb: 'col-span-12 md:col-span-6 xl:col-span-4',
  kachel: 'col-span-6 xl:col-span-3',
} as const

/** Gespeicherte Wahl bereinigen: unbekannte IDs weg, fehlende Karten dazu (OBEN vorne, der Rest hinten). */
export function vervollstaendige(gespeichert: KartenWahl[]): KartenWahl[] {
  const reihenfolge = gespeichert.map((k) => k.id).join()
  const unveraendert = gespeichert.every((k) => k.an) && [ALTE_REIHENFOLGE, VOR_MORGENBERICHT, VOR_RINGEN].some((r) => r.join() === reihenfolge)
  if (unveraendert) return STANDARD
  const bekannt = gespeichert.filter((k) => HEUTE_KARTEN.some((h) => h.id === k.id))
  const neu = STANDARD.filter((s) => !bekannt.some((k) => k.id === s.id))
  return [...neu.filter((k) => OBEN.includes(k.id)), ...bekannt, ...neu.filter((k) => !OBEN.includes(k.id))]
}

export function useHeuteKarten(): [KartenWahl[], (neu: KartenWahl[]) => void, () => void] {
  const [gespeichert, setze] = useEinstellung<KartenWahl[]>('heuteKarten', STANDARD)
  return [vervollstaendige(gespeichert), setze, () => setze(STANDARD)]
}
