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
 * Mit Garmin dazu (optional, `extra`):
 *  HRV 60 Punkte, der wichtigste Teil: voll ab der Untergrenze deines Normalbereichs (von Garmin), 0 Punkte bei 25 % darunter.
 *    Ohne Normalbereich: gegen den eigenen Schnitt der 28 Tage davor (voll ab 95 %, 0 ab 70 %, mind. 7 Vergleichstage).
 *  Body Battery 20 Punkte: Höchstwert des Tages (morgens geladen) / 100.
 * Fehlende Teile fallen weg, der Rest wird auf 100 hochgerechnet.
 */
export interface ErholungExtra {
  hrv?: Map<string, number>
  hrvNorm?: Map<string, [number, number]> // Tag -> [unten, oben]
  bodyBattery?: Map<string, number>
}

export function erholung(tag: string, schlaf: number, ruhepuls: Map<string, number>, training: Map<string, number>, extra: ErholungExtra = {}): Erholung {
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

  // HRV der letzten Nacht
  const hrvHeute = extra.hrv?.get(tag)
  if (hrvHeute !== undefined) {
    const norm = extra.hrvNorm?.get(tag) ?? [...(extra.hrvNorm ?? new Map()).entries()].filter(([t]) => t <= tag).sort().at(-1)?.[1]
    if (norm) {
      punkte.push({ punkte: 60 * begrenzt((hrvHeute - norm[0] * 0.75) / (norm[0] * 0.25)), max: 60 })
      teile.push({ name: 'HRV', info: `${Math.round(hrvHeute)} ms${hrvHeute < norm[0] ? ', unter normal' : hrvHeute > norm[1] ? ', über normal' : ', normal'}` })
    } else {
      const vergleich: number[] = []
      for (let i = 1; i <= 28; i++) {
        const w = extra.hrv?.get(tagPlus(tag, -i))
        if (w !== undefined) vergleich.push(w)
      }
      if (vergleich.length >= 7) {
        const schnitt = vergleich.reduce((s, w) => s + w, 0) / vergleich.length
        punkte.push({ punkte: 60 * begrenzt((hrvHeute / schnitt - 0.7) / 0.25), max: 60 })
        teile.push({ name: 'HRV', info: `${Math.round(hrvHeute)} ms, Schnitt ${Math.round(schnitt)}` })
      }
    }
  }

  // Body Battery: wie voll bist du heute geladen?
  const battery = extra.bodyBattery?.get(tag)
  if (battery !== undefined) {
    punkte.push({ punkte: 20 * begrenzt(battery / 100), max: 20 })
    teile.push({ name: 'Body Battery', info: `auf ${Math.round(battery)} geladen` })
  }

  const summe = punkte.reduce((s, p) => s + p.punkte, 0)
  const moeglich = punkte.reduce((s, p) => s + p.max, 0)
  return { wert: Math.round((summe / moeglich) * 100), teile }
}

/**
 * Warnhinweis: Ist dein Körper gerade auffällig belastet (z. B. Infekt im Anmarsch oder zu viel Training)?
 *  - Ruhepuls an den letzten 2 Tagen (bis heute) jeweils mindestens 5 Schläge über deinem Schnitt der 28 Tage davor, oder
 *  - Ruhepuls heute mindestens 3 über dem Schnitt UND HRV heute unter deinem Normalbereich.
 * Braucht mindestens 7 Vergleichstage. Keine medizinische Aussage. Ohne Auffälligkeit: null.
 */
export function warnung(tag: string, ruhepuls: Map<string, number>, hrv?: Map<string, number>, hrvNorm?: Map<string, [number, number]>): string | null {
  const schnittVor = (t: string) => {
    const w: number[] = []
    for (let i = 1; i <= 28; i++) {
      const x = ruhepuls.get(tagPlus(t, -i))
      if (x !== undefined) w.push(x)
    }
    return w.length >= 7 ? w.reduce((s, x) => s + x, 0) / w.length : null
  }
  const heute = ruhepuls.get(tag)
  const gestern = ruhepuls.get(tagPlus(tag, -1))
  const s = schnittVor(tag)
  if (heute === undefined || s === null) return null
  const sGestern = schnittVor(tagPlus(tag, -1))
  if (gestern !== undefined && sGestern !== null && heute >= s + 5 && gestern >= sGestern + 5) {
    return `Dein Ruhepuls ist seit 2 Tagen deutlich erhöht (${Math.round(heute)} statt ~${Math.round(s)}). Vielleicht bist du krank oder übertrainiert: heute lieber locker machen.`
  }
  const hrvHeute = hrv?.get(tag)
  const norm = hrvNorm?.get(tag)
  if (hrvHeute !== undefined && norm && heute >= s + 3 && hrvHeute < norm[0]) {
    return `Ruhepuls erhöht und HRV unter deinem Normalbereich. Dein Körper ist gerade gestresst: heute lieber locker machen.`
  }
  return null
}
