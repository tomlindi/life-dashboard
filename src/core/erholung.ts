// ERHOLUNGSWERT am Morgen (0 bis 100): ein eigener Richtwert aus Schlaf, Ruhepuls und Training.
// Keine Body Battery und keine medizinische Aussage. Diese Datei rechnet nur, ganz ohne Datenbank (siehe scripts/test-import).
import { tagPlus } from './datum'

export interface Erholung {
  wert: number // 0 bis 100
  teile: { name: string; info: string }[]
}

const begrenzt = (x: number) => Math.min(1, Math.max(0, x))

/** Belastung eines Workouts: Dauer in Minuten mal Anstrengung (ohne Angabe 5 von 10). */
export const trainingsLast = (dauerMin: number, anstrengung?: number) => dauerMin * (anstrengung ?? 5)

/** Text zum Wert: ab 80 gut, ab 60 mäßig, sonst wenig erholt. */
export const erholungText = (wert: number) => (wert >= 80 ? 'Gut erholt' : wert >= 60 ? 'Mäßig erholt' : 'Wenig erholt')

/**
 * Schlaf 50 Punkte (0 bis 100 des Schlafs), Ruhepuls 30 Punkte, Training 20 Punkte.
 *  Ruhepuls: voll bis zum eigenen Schnitt der 28 Tage davor, 0 Punkte ab 8 Schlägen darüber (nur mit Wert heute und mind. 7 Vergleichstagen).
 *  Training: Last von gestern und vorgestern gegen das übliche Zwei-Tage-Pensum der Tage 28 bis 3 davor,
 *  voll bis Verhältnis 1, 0 Punkte ab dem Dreifachen (nur wenn dein erstes Training
 *  in diesem Zeitraum mindestens 14 Tage her ist, sonst wäre das übliche Pensum zu niedrig geschätzt).
 * Fehlende Teile fallen weg, der Rest wird auf 100 hochgerechnet.
 */
export function erholung(tag: string, schlaf: number, ruhepuls: Map<string, number>, training: Map<string, number>): Erholung {
  const punkte: { punkte: number; max: number }[] = [{ punkte: 50 * begrenzt(schlaf / 100), max: 50 }]
  const teile: Erholung['teile'] = [{ name: 'Schlaf', info: `${Math.round(schlaf)} von 100` }]

  // Ruhepuls gegen den eigenen Schnitt der 28 Tage davor
  const heutePuls = ruhepuls.get(tag)
  if (heutePuls !== undefined) {
    const vergleich: number[] = []
    for (let i = 1; i <= 28; i++) {
      const w = ruhepuls.get(tagPlus(tag, -i))
      if (w !== undefined) vergleich.push(w)
    }
    if (vergleich.length >= 7) {
      const schnitt = vergleich.reduce((s, w) => s + w, 0) / vergleich.length
      punkte.push({ punkte: 30 * begrenzt(1 - Math.max(0, heutePuls - schnitt) / 8), max: 30 })
      teile.push({ name: 'Ruhepuls', info: `${Math.round(heutePuls)}, Schnitt ${Math.round(schnitt)}` })
    }
  }

  // Training der letzten zwei Tage gegen das übliche Pensum
  let uebliche = 0
  let aeltestes = 0 // vor so vielen Tagen war das erste Training
  for (let i = 3; i <= 28; i++) {
    const last = training.get(tagPlus(tag, -i)) ?? 0
    uebliche += last
    if (last > 0) aeltestes = i
  }
  if (aeltestes >= 14) {
    const pensum = (uebliche / 26) * 2
    const letzte = (training.get(tagPlus(tag, -1)) ?? 0) + (training.get(tagPlus(tag, -2)) ?? 0)
    const verhaeltnis = letzte / pensum
    punkte.push({ punkte: 20 * begrenzt(1 - (verhaeltnis - 1) / 2), max: 20 })
    teile.push({ name: 'Training', info: verhaeltnis > 1.05 ? 'mehr als üblich' : verhaeltnis < 0.5 ? 'weniger als üblich' : 'wie üblich' })
  }

  const summe = punkte.reduce((s, p) => s + p.punkte, 0)
  const moeglich = punkte.reduce((s, p) => s + p.max, 0)
  return { wert: Math.round((summe / moeglich) * 100), teile }
}
