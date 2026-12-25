// Health-Werte aus der Datenbank lesen (für die Seiten).
// Rechnen (Nächte, Schlafindex, Einheiten) steckt in core/health.ts, hier geht es nur ums Abholen.
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type HealthWert } from './db'
import { heute, tagPlus } from './datum'
import { TAGESMITTEL, TAGESSUMMEN, bevorzugeGarmin, nachtAusGarmin, naechte, type HealthArt, type Nacht } from './health'

/** So viele ml zählt ein Glas beim Wasser-Zähler. */
export const GLAS_ML = 250

/** Alle Health-Werte einer Art von Tag `von` bis Tag `bis` (beide inklusive, "JJJJ-MM-TT"). */
export const ladeHealth = (art: HealthArt, von: string, bis: string) => db.health.where('[art+tag]').between([art, von], [art, bis], true, true).toArray()

/**
 * Tageswerte einer Art: Tag -> Zahl.
 * Schritte, Wasser, Kalorien … werden pro Tag addiert; Puls: Durchschnitt des Tages (gerundet);
 * Gewicht, KFA, Größe, Ruhepuls: der letzte Wert des Tages.
 */
export function tageswerte(werte: HealthWert[], art: HealthArt): Map<string, number> {
  const ergebnis = new Map<string, number>()
  const anzahl = new Map<string, number>() // Messungen pro Tag, für den Durchschnitt
  // Gruppiert der Kurzbefehl nach Tag, steht an Tagen ohne Messung eine 0. Bei Puls, Gewicht usw. ist das kein echter Wert.
  const nullZaehlt = TAGESSUMMEN.includes(art)
  const sortiert = bevorzugeGarmin(werte.filter((w) => w.art === art && w.wert !== undefined && (nullZaehlt || w.wert > 0))).sort((a, b) => a.start.localeCompare(b.start))
  for (const w of sortiert) {
    const addieren = TAGESSUMMEN.includes(art) || TAGESMITTEL.includes(art)
    ergebnis.set(w.tag, addieren ? (ergebnis.get(w.tag) ?? 0) + w.wert! : w.wert!)
    anzahl.set(w.tag, (anzahl.get(w.tag) ?? 0) + 1)
  }
  if (TAGESMITTEL.includes(art)) for (const [tag, summe] of ergebnis) ergebnis.set(tag, Math.round(summe / anzahl.get(tag)!))
  return ergebnis
}

/** Hook: Tageswerte mehrerer Arten für die letzten `tage` Tage (inklusive heute). */
export function useHealthTage(arten: HealthArt[], tage: number): Partial<Record<HealthArt, Map<string, number>>> {
  const von = tagPlus(heute(), -(tage - 1))
  return (
    useLiveQuery(async () => {
      const ergebnis: Partial<Record<HealthArt, Map<string, number>>> = {}
      for (const art of arten) ergebnis[art] = tageswerte(await ladeHealth(art, von, heute()), art)
      return ergebnis
    }, [arten.join(','), von]) ?? {}
  )
}

/** Hook: alle Werte einer Art (für Verläufe wie Gewicht oder KFA), älteste zuerst, ein Wert pro Tag. */
export function useHealthVerlauf(art: HealthArt): { datum: string; wert: number }[] {
  return (
    useLiveQuery(async () => {
      const proTag = tageswerte(await db.health.where('art').equals(art).toArray(), art)
      return [...proTag].map(([datum, wert]) => ({ datum, wert })).sort((a, b) => a.datum.localeCompare(b.datum))
    }, [art]) ?? []
  )
}

/**
 * Nächte der letzten `tage` Tage, neueste zuerst: aus den Health-Schlafphasen und aus Garmin direkt.
 * Gibt es für eine Nacht beides, zählt Garmin (gleiche Regel wie bei den Tageswerten).
 */
export async function ladeNaechte(von: string, bis: string): Promise<Nacht[]> {
  const ausHealth = naechte(await ladeHealth('schlaf', von, bis))
  const ausGarmin = (await db.schlaf.where('datum').between(von, bis, true, true).toArray())
    .filter((s) => s.quelle === 'garmin')
    .map(nachtAusGarmin)
    .filter((n): n is Nacht => n !== null)
  const garminTage = new Set(ausGarmin.map((n) => n.datum))
  return [...ausGarmin, ...ausHealth.filter((n) => !garminTage.has(n.datum))].sort((a, b) => b.datum.localeCompare(a.datum))
}

/** Hook: Nächte (Health + Garmin) der letzten `tage` Tage, neueste zuerst. */
export function useHealthNaechte(tage = 60): Nacht[] {
  const von = tagPlus(heute(), -tage)
  return useLiveQuery(() => ladeNaechte(von, heute()), [von]) ?? []
}
