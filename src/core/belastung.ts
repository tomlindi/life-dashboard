// TRAININGSBELASTUNG: eine Zahl pro Workout ("Punkte"), damit man Wochen vergleichen kann.
// Reihenfolge: Pulszonen von Garmin (Minuten × Gewicht der Zone) > Ø Puls > eigene Anstrengung > nur Dauer.
// Krafttraining: Der Puls sagt dort wenig, deshalb zählt der höhere Wert aus Puls und Anstrengung.
// Rechnet nur (ohne Datenbank), siehe scripts/test-import.
import type { Workout } from './db'

/** Punkte pro Minute in Zone 1 bis 5. Harte Minuten zählen überproportional. */
const GEWICHT = [1, 2, 3, 5, 7]

/** Belastung eines Workouts in Punkten (etwa: 60 Minuten locker in Zone 2 = 120). */
export function belastung(w: Pick<Workout, 'dauerMin' | 'zonenMin' | 'pulsSchnitt' | 'anstrengung'> & { art?: string }): number {
  // Anstrengung 1–10 auf 0,5 bis 5 Punkte pro Minute abbilden; ohne Angabe 2,5
  const gefuehlt = Math.round(w.dauerMin * (w.anstrengung ? w.anstrengung / 2 : 2.5))
  const puls = nachPuls(w)
  if (puls === null) return gefuehlt
  return w.art === 'Gym' ? Math.max(puls, gefuehlt) : puls
}

function nachPuls(w: Pick<Workout, 'dauerMin' | 'zonenMin' | 'pulsSchnitt'>): number | null {
  if (w.zonenMin?.length) return Math.round(w.zonenMin.reduce((s, min, i) => s + min * (GEWICHT[i] ?? 0), 0))
  if (!w.pulsSchnitt) return null
  // Ø Puls grob einer Zone zuordnen (bei max. ~200): unter 120 = 1, 120–139 = 2, 140–159 = 3, 160–174 = 4, darüber 5
  const zone = w.pulsSchnitt < 120 ? 1 : w.pulsSchnitt < 140 ? 2 : w.pulsSchnitt < 160 ? 3 : w.pulsSchnitt < 175 ? 4 : 5
  return Math.round(w.dauerMin * GEWICHT[zone - 1])
}

/**
 * Punkte eines Tages auf einer Skala von 0 bis 100. Je höher, desto schwerer steigt sie weiter:
 * 60 min locker in Zone 2 (120 Punkte) = 45 · 300 Punkte = 78 · 600 Punkte = 95.
 */
export const tagesBelastung = (punkte: number) => Math.round(100 * (1 - Math.exp(-punkte / 200)))

export type Bewertung = 'zu wenig' | 'genau richtig' | 'zu viel' | 'zu wenig Daten'

/**
 * Diese Woche gegen den Schnitt der 4 Wochen davor (Verhältnis "akut zu chronisch"):
 * unter 0,8 = zu wenig, 0,8 bis 1,3 = genau richtig, über 1,3 = zu viel. Ohne Vergleich: zu wenig Daten.
 */
export function wochenBewertung(dieseWoche: number, vorherigeVier: number[]): { verhaeltnis: number | null; bewertung: Bewertung } {
  const mitTraining = vorherigeVier.filter((w) => w > 0)
  if (mitTraining.length < 2) return { verhaeltnis: null, bewertung: 'zu wenig Daten' }
  const schnitt = vorherigeVier.reduce((s, w) => s + w, 0) / vorherigeVier.length
  const verhaeltnis = dieseWoche / schnitt
  return { verhaeltnis, bewertung: verhaeltnis < 0.8 ? 'zu wenig' : verhaeltnis > 1.3 ? 'zu viel' : 'genau richtig' }
}
