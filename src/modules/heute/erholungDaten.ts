// Gemeinsamer Hook für den Erholungswert von heute (Karte "Erholung" und Morgenbericht rechnen damit dasselbe).
// Schlaf: Schlafindex der Nacht (Health oder Garmin), sonst Stunden im Verhältnis zum Ziel.
// Dazu Ruhepuls, Training (Belastung der letzten Tage), HRV mit Normalbereich und Body Battery von Garmin.
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../core/db'
import { heute, tagPlus, tagVon } from '../../core/datum'
import { belastung } from '../../core/belastung'
import { erholung, warnung, type Erholung } from '../../core/erholung'
import { useEinstellung } from '../../core/einstellungen'
import { groessterVerlust, schlafIndex } from '../../core/health'
import { useHealthNaechte, useHealthTage } from '../../core/healthDaten'
import { ohneDoppelte } from '../fitness/workouts'

export interface ErholungHeute {
  erholung: Erholung | null // null = noch kein Schlaf von heute
  warnung: string | null
  tipp: string | null // Warnung geht vor, sonst der größte Punktverlust der letzten Nacht, ohne Daten nichts
  schlaf: number | null // Schlafindex der Nacht, 0 bis 100
  trainingHeute: number // Belastungspunkte der Trainings von heute
  hrv?: number
  hrvNorm?: [number, number]
  bodyBattery?: number
}

export function useErholungHeute(): ErholungHeute {
  const h = heute()
  const [ziel] = useEinstellung<number>('schlafZiel', 8)
  const naechte = useHealthNaechte(60)
  const schlafHeute = useLiveQuery(() => db.schlaf.get(h), [h])
  const werte = useHealthTage(['ruhepuls', 'hrv', 'hrvNormUnten', 'hrvNormOben', 'bodyBattery'], 30)
  const workouts = useLiveQuery(async () => ohneDoppelte(await db.workouts.where('start').aboveOrEqual(tagPlus(h, -30)).toArray()), [h]) ?? []

  const puls = werte.ruhepuls ?? new Map<string, number>()
  const hrvNorm = new Map<string, [number, number]>()
  for (const [tag, unten] of werte.hrvNormUnten ?? []) {
    const oben = werte.hrvNormOben?.get(tag)
    if (oben !== undefined) hrvNorm.set(tag, [unten, oben])
  }
  const training = new Map<string, number>()
  for (const w of workouts) training.set(tagVon(w.start), (training.get(tagVon(w.start)) ?? 0) + belastung(w))

  const nacht = naechte.find((n) => n.datum === h)
  const schlaf = nacht ? schlafIndex(nacht, ziel, naechte).wert : schlafHeute ? Math.min(100, (schlafHeute.stunden / ziel) * 100) : null
  const warn = warnung(h, puls, werte.hrv, hrvNorm)
  const verlust = nacht ? groessterVerlust(schlafIndex(nacht, ziel, naechte)) : null
  const tipp = warn ?? (verlust?.tipp ? `Beim Schlaf (${verlust.name}): ${verlust.tipp}` : nacht ? 'Letzte Nacht war rundum gut. Weiter so.' : null)
  const extra = { hrv: werte.hrv, hrvNorm, bodyBattery: werte.bodyBattery }
  return {
    erholung: schlaf === null ? null : erholung(h, schlaf, puls, training, extra),
    warnung: warn,
    tipp,
    schlaf,
    trainingHeute: training.get(h) ?? 0,
    hrv: werte.hrv?.get(h),
    hrvNorm: hrvNorm.get(h) ?? [...hrvNorm.entries()].sort().at(-1)?.[1],
    bodyBattery: werte.bodyBattery?.get(h),
  }
}
