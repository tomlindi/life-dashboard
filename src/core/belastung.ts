// TRAININGSBELASTUNG: eine Zahl pro Workout ("Punkte"), damit man Wochen vergleichen kann.
// Reihenfolge: Pulszonen von Garmin (Minuten × Zone 1..5) > Ø Puls > eigene Anstrengung > nur Dauer.
// Rechnet nur (ohne Datenbank), siehe scripts/test-import.
import type { Workout } from './db'

/** Belastung eines Workouts in Punkten (etwa: 60 Minuten locker in Zone 2 = 120). */
export function belastung(w: Pick<Workout, 'dauerMin' | 'zonenMin' | 'pulsSchnitt' | 'anstrengung'>): number {
  if (w.zonenMin?.length) return Math.round(w.zonenMin.reduce((s, min, i) => s + min * (i + 1), 0))
  if (w.pulsSchnitt) {
    // Ø Puls grob einer Zone zuordnen (bei max. ~200): unter 120 = 1, 120–139 = 2, 140–159 = 3, 160–174 = 4, darüber 5
    const zone = w.pulsSchnitt < 120 ? 1 : w.pulsSchnitt < 140 ? 2 : w.pulsSchnitt < 160 ? 3 : w.pulsSchnitt < 175 ? 4 : 5
    return Math.round(w.dauerMin * zone)
  }
  // Anstrengung 1–10 auf Zone 1–5 abbilden; ohne Angabe mittlere Zone 2,5
  return Math.round(w.dauerMin * (w.anstrengung ? w.anstrengung / 2 : 2.5))
}

/** Höchstwert der Tagesbelastung */
export const BELASTUNG_MAX = 21

/**
 * Punkte eines Tages auf einer Skala von 0 bis 21. Je höher, desto schwerer steigt sie weiter:
 * 60 min locker in Zone 2 (120 Punkte) = 9,5 · 300 Punkte = 16,3 · 600 Punkte = 20.
 */
export const tagesBelastung = (punkte: number) => Math.round(BELASTUNG_MAX * (1 - Math.exp(-punkte / 200)) * 10) / 10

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
