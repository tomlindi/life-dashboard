// APPLE HEALTH: Werte aus Life Sync verstehen und auswerten.
//
// Jede Health-Zeile vom Kurzbefehl hat dasselbe Format:
//   {"typ":"health","art":"schritte","start":"2026-10-12T00:00:00+02:00","ende":"2026-10-13T00:00:00+02:00","wert":"8432","einheit":"count"}
// "wert" ist Text und kann Einheiten oder ein Komma enthalten ("72,4 kg", "0,18", "1,5 l").
//
// Diese Datei hat absichtlich keine Verbindung zur Datenbank: Sie rechnet nur.
// So lässt sie sich einfach testen (siehe scripts/test-import.mjs).

const STUNDE = 3_600_000
const MINUTE = 60_000

// ---------- Arten ----------

export type HealthArt =
  | 'schritte' | 'schlaf' | 'gewicht' | 'groesse' | 'kfa' | 'wasser' | 'alkohol' | 'kalorien' | 'protein' | 'kohlenhydrate' | 'fett' | 'puls' | 'ruhepuls'
  // Weitere Werte, die Uhren wie Garmin an Apple Health schicken (je nach Modell und Freigabe in Health)
  | 'aktivEnergie' | 'ruheEnergie' | 'distanz' | 'stockwerke' | 'hrv' | 'sauerstoff' | 'atemfrequenz' | 'blutdruckSys' | 'blutdruckDia' | 'achtsamkeit' | 'vo2max'
  // Nur direkt von Garmin (über den Worker), nicht aus Apple Health
  | 'bodyBattery' | 'stress' | 'bodyBatteryMin' | 'bodyBatteryJetzt' | 'hrvNormUnten' | 'hrvNormOben'

/** Erkennt die Art, auch mit anderer Schreibweise oder auf Englisch. Unbekannt -> null. */
export function healthArt(roh: unknown): HealthArt | null {
  const s = String(roh ?? '')
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
  if (/^(schritte|steps?|step ?count)$/.test(s)) return 'schritte'
  if (/^(schlaf|schlafanalyse|sleep|sleep ?analysis)$/.test(s)) return 'schlaf'
  if (/^(gewicht|koerpergewicht|weight|body ?mass)$/.test(s)) return 'gewicht'
  if (/^(groesse|koerpergroesse|height)$/.test(s)) return 'groesse'
  if (/^(kfa|koerperfett|koerperfettanteil|body ?fat( percentage)?)$/.test(s)) return 'kfa'
  if (/^(wasser|water)$/.test(s)) return 'wasser'
  if (/^(alkohol|alkoholische getraenke|alcohol(ic beverages)?)$/.test(s)) return 'alkohol'
  if (/^(kalorien|kcal|energie|nahrungsenergie|dietary ?energy|energy|calories)$/.test(s)) return 'kalorien'
  if (/^(protein|eiweiss)$/.test(s)) return 'protein'
  if (/^(kohlenhydrate|carbs|carbohydrates)$/.test(s)) return 'kohlenhydrate'
  if (/^(fett|fat|total ?fat)$/.test(s)) return 'fett'
  if (/^(puls|herzfrequenz|heart ?rate)$/.test(s)) return 'puls'
  if (/^(ruhepuls|ruheherzfrequenz|resting ?heart ?rate)$/.test(s)) return 'ruhepuls'
  if (/^(aktive ?energie|aktivenergie|aktive ?kalorien|active ?energy( burned)?|active ?calories)$/.test(s)) return 'aktivEnergie'
  if (/^(ruheenergie|ruhe ?energie|grundumsatz|resting ?energy|basal ?energy( burned)?|resting ?calories)$/.test(s)) return 'ruheEnergie'
  if (/^(distanz|strecke|gehen ?\+? ?laufen( distanz)?|distanz gehen ?\+? ?laufen|walking ?\+? ?running ?distance|distance)$/.test(s)) return 'distanz'
  if (/^(stockwerke|etagen|treppen|flights ?climbed|floors( climbed)?)$/.test(s)) return 'stockwerke'
  if (/^(hrv|herzfrequenzvariabilitaet|heart ?rate ?variability)$/.test(s)) return 'hrv'
  if (/^(sauerstoff|blutsauerstoff|sauerstoffsaettigung|spo2|pulse ?ox|blood ?oxygen|oxygen ?saturation)$/.test(s)) return 'sauerstoff'
  if (/^(atemfrequenz|atmung|respiration|respiratory ?rate)$/.test(s)) return 'atemfrequenz'
  if (/^(blutdruck ?sys(tolisch)?|systolisch|blood ?pressure ?systolic|systolic)$/.test(s)) return 'blutdruckSys'
  if (/^(blutdruck ?dia(stolisch)?|diastolisch|blood ?pressure ?diastolic|diastolic)$/.test(s)) return 'blutdruckDia'
  if (/^(achtsamkeit|achtsamkeitsminuten|achtsame ?minuten|mindful ?minutes|mindfulness|mindful ?session)$/.test(s)) return 'achtsamkeit'
  if (/^(vo2 ?max|cardiofitness|cardio ?fitness)$/.test(s)) return 'vo2max'
  if (/^(body ?battery|bodybattery)$/.test(s)) return 'bodyBattery'
  if (/^(stress|stresslevel|stress ?level)$/.test(s)) return 'stress'
  if (s === 'bodybatterymin') return 'bodyBatteryMin'
  if (s === 'bodybatteryjetzt') return 'bodyBatteryJetzt'
  if (s === 'hrvnormunten') return 'hrvNormUnten'
  if (s === 'hrvnormoben') return 'hrvNormOben'
  return null
}

/** Arten, bei denen der Durchschnitt des Tages zählt (viele Messungen pro Tag). */
export const TAGESMITTEL: HealthArt[] = ['puls', 'hrv', 'sauerstoff', 'atemfrequenz']

/** Arten, die pro Tag addiert werden (alle übrigen: der letzte Messwert des Tages zählt). */
export const TAGESSUMMEN: HealthArt[] = ['schritte', 'wasser', 'alkohol', 'kalorien', 'protein', 'kohlenhydrate', 'fett', 'aktivEnergie', 'ruheEnergie', 'distanz', 'stockwerke', 'achtsamkeit']

/** Arten, deren Wert die Dauer der Messung ist (Start bis Ende), wenn der Kurzbefehl keine Zahl mitschickt. */
export const DAUER_ARTEN: HealthArt[] = ['achtsamkeit']

/** Anzeige-Namen, z. B. für die Import-Meldung. */
export const ART_NAMEN: Record<HealthArt, string> = {
  schritte: 'Schritte',
  schlaf: 'Schlaf',
  gewicht: 'Gewicht',
  groesse: 'Größe',
  kfa: 'KFA',
  wasser: 'Wasser',
  alkohol: 'Alkohol',
  kalorien: 'Kalorien',
  protein: 'Protein',
  kohlenhydrate: 'Kohlenhydrate',
  fett: 'Fett',
  puls: 'Puls',
  ruhepuls: 'Ruhepuls',
  aktivEnergie: 'Aktive Energie',
  ruheEnergie: 'Ruheenergie',
  distanz: 'Distanz',
  stockwerke: 'Stockwerke',
  hrv: 'HRV',
  sauerstoff: 'Blutsauerstoff',
  atemfrequenz: 'Atemfrequenz',
  blutdruckSys: 'Blutdruck sys.',
  blutdruckDia: 'Blutdruck dia.',
  achtsamkeit: 'Achtsamkeit',
  vo2max: 'VO2max',
  bodyBattery: 'Body Battery',
  stress: 'Stress',
  bodyBatteryMin: 'Body Battery (Tiefstwert)',
  bodyBatteryJetzt: 'Body Battery (zuletzt)',
  hrvNormUnten: 'HRV-Normalbereich unten',
  hrvNormOben: 'HRV-Normalbereich oben',
}

/** Einheit, in der die App den Wert speichert und anzeigt. */
export const ART_EINHEIT: Record<HealthArt, string> = {
  schritte: '', schlaf: 'h', gewicht: 'kg', groesse: 'cm', kfa: '%', wasser: 'ml', alkohol: '', kalorien: 'kcal', protein: 'g', kohlenhydrate: 'g', fett: 'g',
  puls: 'bpm', ruhepuls: 'bpm', aktivEnergie: 'kcal', ruheEnergie: 'kcal', distanz: 'km', stockwerke: '', hrv: 'ms', sauerstoff: '%', atemfrequenz: '/min',
  blutdruckSys: 'mmHg', blutdruckDia: 'mmHg', achtsamkeit: 'min', vo2max: '', bodyBattery: '', stress: '', bodyBatteryMin: '', bodyBatteryJetzt: '', hrvNormUnten: 'ms', hrvNormOben: 'ms',
}

/**
 * Kommt ein Tageswert direkt von Garmin UND über Apple Health (Garmin schreibt ja auch dorthin),
 * zählt an diesem Tag nur der Garmin-Wert. Sonst würden z. B. Schritte doppelt addiert.
 */
export function bevorzugeGarmin<T extends { tag: string; quelle?: string }>(werte: T[]): T[] {
  const garminTage = new Set(werte.filter((w) => w.quelle === 'garmin').map((w) => w.tag))
  return garminTage.size ? werte.filter((w) => !garminTage.has(w.tag) || w.quelle === 'garmin') : werte
}

// ---------- Zahlen lesen ----------

/**
 * Liest eine Zahl aus Text, egal wie sie geschrieben ist:
 * "72,4 kg" -> 72.4 · "8.432" -> 8432 · "1.234,5" -> 1234.5 · "1,234.5" -> 1234.5 · "0,18" -> 0.18 · "18 %" -> 18
 */
export function leseZahl(x: unknown): number {
  if (typeof x === 'number') return x
  if (typeof x !== 'string') return NaN
  const treffer = x.replace(/\s/g, '').match(/-?[\d.,]*\d/)
  if (!treffer) return NaN
  let s = treffer[0]
  const komma = s.lastIndexOf(',')
  const punkt = s.lastIndexOf('.')
  if (komma >= 0 && punkt >= 0) {
    // Beides vorhanden: das letzte Zeichen von beiden ist das Dezimalzeichen
    s = komma > punkt ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  } else if (komma >= 0) {
    // Nur Komma: "72,4" Dezimal. Mehrere Kommas ("1,234,567") = Tausender
    s = (s.match(/,/g)!.length > 1 ? s.replace(/,/g, '') : s.replace(',', '.'))
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    // "8.432" oder "1.234.567": deutscher Tausenderpunkt (genau drei Ziffern dahinter)
    s = s.replace(/\./g, '')
  }
  return parseFloat(s)
}

/**
 * Rechnet in die Standardeinheit der App um:
 * Gewicht kg · Größe cm · KFA % · Wasser ml · Kalorien/Energie kcal · Makros g · Puls/Atemfrequenz pro Minute ·
 * Distanz km · Blutsauerstoff % · HRV ms · Achtsamkeit min · Schritte/Alkohol/Stockwerke Anzahl.
 * `einheit` ist das Feld "einheit" plus der Text aus "wert" (z. B. "72,4 kg").
 */
export function inStandardEinheit(art: HealthArt, zahl: number, einheit: string): number {
  const e = einheit.toLowerCase()
  switch (art) {
    case 'gewicht':
      if (/\blb|pfund|pound/.test(e)) return zahl * 0.45359237
      if (/(^|[^k])g\b/.test(e) && zahl > 500) return zahl / 1000 // Gramm
      return zahl
    case 'groesse':
      if (/\bcm\b/.test(e)) return zahl
      if (/\bm\b/.test(e) || zahl < 3) return zahl * 100 // Meter -> cm
      return zahl
    case 'kfa':
      return zahl <= 1 ? zahl * 100 : zahl // 0,18 -> 18 %
    case 'wasser':
      if (/\bml\b/.test(e)) return zahl
      if (/\bcl\b/.test(e)) return zahl * 10
      if (/fl.?oz/.test(e)) return zahl * 29.5735
      if (/\bl\b|liter/.test(e) || zahl < 20) return zahl * 1000 // Liter -> ml
      return zahl
    case 'kalorien':
      return /\bkj\b/.test(e) ? zahl / 4.184 : zahl
    case 'protein':
    case 'kohlenhydrate':
    case 'fett':
      return /\bmg\b/.test(e) ? zahl / 1000 : zahl
    case 'puls':
    case 'ruhepuls':
    case 'atemfrequenz':
      return /\/\s*s\b/.test(e) ? zahl * 60 : zahl // pro Sekunde -> pro Minute
    case 'aktivEnergie':
    case 'ruheEnergie':
      return /\bkj\b/.test(e) ? zahl / 4.184 : zahl
    case 'distanz':
      if (/\bkm\b/.test(e)) return zahl
      if (/\bmi\b|meile|mile/.test(e)) return zahl * 1.609344
      if (/\bm\b|meter/.test(e) || zahl > 200) return zahl / 1000 // Meter -> km
      return zahl
    case 'sauerstoff':
      return zahl <= 1 ? zahl * 100 : zahl // 0,97 -> 97 %
    case 'hrv':
      return /\bs\b/.test(e) && zahl < 5 ? zahl * 1000 : zahl // Sekunden -> ms
    case 'achtsamkeit':
      if (/\bs(ek|ec)?\b|sekunde|second/.test(e)) return zahl / 60
      if (/\bh\b|std|stunde|hour/.test(e)) return zahl * 60
      return zahl
    default:
      return zahl
  }
}

// ---------- Schlaf ----------

export type SchlafPhase = 'kern' | 'tief' | 'rem' | 'schlafend' | 'wach' | 'bett'

/** "Kern", "Core", "Tief", "Deep", "REM", "Wach", "Awake", "Im Bett", "In Bed", "Schlafend", "Asleep" … */
export function schlafPhase(roh: unknown): SchlafPhase {
  const s = String(roh ?? '').toLowerCase()
  if (/rem/.test(s)) return 'rem'
  if (/tief|deep/.test(s)) return 'tief'
  if (/kern|core|leicht|light/.test(s)) return 'kern'
  if (/bett|bed/.test(s)) return 'bett'
  if (/wach|awake/.test(s)) return 'wach'
  return 'schlafend' // "Schlafend", "Asleep", "Unspecified" und Unbekanntes
}

export const SCHLAF_PHASEN: { key: SchlafPhase; name: string; farbe: string }[] = [
  { key: 'wach', name: 'Wach', farbe: '#FF9F0A' },
  { key: 'rem', name: 'REM', farbe: '#64D2FF' },
  { key: 'kern', name: 'Kern', farbe: '#0A84FF' },
  { key: 'tief', name: 'Tief', farbe: '#5E5CE6' },
  { key: 'schlafend', name: 'Schlafend', farbe: '#40C8E0' },
]

/** Ein Schlaf-Eintrag, wie er für die Auswertung gebraucht wird. */
export interface PhasenEintrag {
  start: string // ISO
  ende?: string
  phase?: SchlafPhase
}

export interface Nacht {
  datum: string // "JJJJ-MM-TT" (der Morgen, an dem du aufwachst)
  einschlafen: string // ISO: Beginn der ersten Schlafphase
  aufwachen: string // ISO: Ende der letzten Schlafphase
  minuten: Record<SchlafPhase, number>
  schlafMin: number // Kern + Tief + REM (bzw. "Schlafend", wenn es keine Phasen gibt)
  hatPhasen: boolean // true = Kern/Tief/REM vorhanden (meist von der Apple Watch)
}

/** Lokaler Tag "JJJJ-MM-TT" eines Zeitpunkts (in Millisekunden). */
const tagAus = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Zu welcher Nacht gehört eine Phase? Alles, was zwischen 12:00 am Vortag und 12:00 beginnt,
 * zählt zur Nacht, die an diesem Morgen endet. (Start + 12 h ergibt genau diesen Tag.)
 */
export const nachtVon = (startIso: string) => tagAus(Date.parse(startIso) + 12 * STUNDE)

/** Gesamtlänge mehrerer Zeitspannen in Minuten; Überlappungen (Uhr + iPhone) zählen nur einmal. */
export function vereinigteMinuten(spannen: [number, number][]): number {
  const sortiert = spannen.filter(([s, e]) => e > s).sort((a, b) => a[0] - b[0])
  let summe = 0
  let akt: [number, number] | null = null
  for (const [s, e] of sortiert) {
    if (akt && s <= akt[1]) akt[1] = Math.max(akt[1], e)
    else {
      if (akt) summe += akt[1] - akt[0]
      akt = [s, e]
    }
  }
  if (akt) summe += akt[1] - akt[0]
  return summe / MINUTE
}

/** Fasst einzelne Schlafphasen zu Nächten zusammen (neueste zuerst). */
export function naechte(eintraege: PhasenEintrag[]): Nacht[] {
  const proNacht = new Map<string, { phase: SchlafPhase; s: number; e: number }[]>()
  for (const x of eintraege) {
    const s = Date.parse(x.start)
    const e = x.ende ? Date.parse(x.ende) : NaN
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) continue
    const n = nachtVon(x.start)
    if (!proNacht.has(n)) proNacht.set(n, [])
    proNacht.get(n)!.push({ phase: x.phase ?? 'schlafend', s, e })
  }

  const ergebnis: Nacht[] = []
  for (const [datum, phasen] of proNacht) {
    // Liefert die Uhr echte Phasen, sind "Schlafend"-Einträge (z. B. vom iPhone) doppelt -> weglassen
    const hatPhasen = phasen.some((p) => p.phase === 'kern' || p.phase === 'tief' || p.phase === 'rem')
    const genutzt = hatPhasen ? phasen.filter((p) => p.phase !== 'schlafend') : phasen
    const minuten = {} as Record<SchlafPhase, number>
    for (const { key } of [...SCHLAF_PHASEN, { key: 'bett' as const }]) {
      minuten[key] = vereinigteMinuten(genutzt.filter((p) => p.phase === key).map((p) => [p.s, p.e]))
    }
    const schlaf = genutzt.filter((p) => p.phase !== 'wach' && p.phase !== 'bett')
    const schlafMin = vereinigteMinuten(schlaf.map((p) => [p.s, p.e]))
    if (schlafMin === 0) continue // nur "Im Bett"/"Wach": kein Schlaf gemessen
    ergebnis.push({
      datum,
      einschlafen: new Date(Math.min(...schlaf.map((p) => p.s))).toISOString(),
      aufwachen: new Date(Math.max(...schlaf.map((p) => p.e))).toISOString(),
      minuten,
      schlafMin,
      hatPhasen,
    })
  }
  return ergebnis.sort((a, b) => b.datum.localeCompare(a.datum))
}

/** Einschlafzeit als Minuten ab 18:00 (so liegen 23:30 und 00:30 nah beieinander statt 23 h auseinander). */
function minutenAb18Uhr(iso: string) {
  const d = new Date(iso)
  return (((d.getHours() - 18 + 24) % 24) * 60 + d.getMinutes())
}

export interface SchlafIndex {
  wert: number // 0 bis 100
  teile: { name: string; punkte: number; max: number }[]
}

/**
 * EIGENER Schlafindex 0–100 (nicht Apples Schlafwert):
 *   Dauer im Verhältnis zum Ziel   40 Punkte  (voll ab Ziel)
 *   Anteil Tief + REM              25 Punkte  (voll ab 40 % der Schlafzeit)
 *   Wachzeit in der Nacht          15 Punkte  (voll bei 0 min, 0 Punkte ab 60 min)
 *   Regelmäßigkeit                 20 Punkte  (Einschlafzeit vs. Ø der 7 Nächte davor; 0 Punkte ab 90 min Abweichung)
 * Ohne Phasen (nur "Schlafend") zählen nur Dauer und Regelmäßigkeit, hochgerechnet auf 100.
 * `vorher` = die Nächte VOR dieser (beliebige Reihenfolge).
 */
export function schlafIndex(nacht: Nacht, zielStunden: number, vorher: Nacht[]): SchlafIndex {
  const begrenzt = (x: number) => Math.min(1, Math.max(0, x))
  const dauer = begrenzt(nacht.schlafMin / 60 / zielStunden)

  // Regelmäßigkeit: ohne Vergleichsnächte volle Punkte (es gibt noch nichts zu vergleichen)
  const vergleich = vorher
    .filter((n) => n.datum < nacht.datum && n.einschlafen)
    .sort((a, b) => b.datum.localeCompare(a.datum))
    .slice(0, 7)
  let regel = 1
  if (vergleich.length) {
    const schnitt = vergleich.reduce((s, n) => s + minutenAb18Uhr(n.einschlafen), 0) / vergleich.length
    regel = begrenzt(1 - Math.abs(minutenAb18Uhr(nacht.einschlafen) - schnitt) / 90)
  }

  const teile = nacht.hatPhasen
    ? [
        { name: 'Dauer', punkte: 40 * dauer, max: 40 },
        { name: 'Tief + REM', punkte: 25 * begrenzt((nacht.minuten.tief + nacht.minuten.rem) / nacht.schlafMin / 0.4), max: 25 },
        { name: 'Wachzeit', punkte: 15 * begrenzt(1 - nacht.minuten.wach / 60), max: 15 },
        { name: 'Regelmäßigkeit', punkte: 20 * regel, max: 20 },
      ]
    : [
        { name: 'Dauer', punkte: 60 * dauer, max: 60 },
        { name: 'Regelmäßigkeit', punkte: 40 * regel, max: 40 },
      ]
  // Ohne Einschlafzeit lässt sich die Regelmäßigkeit nicht bewerten: weglassen und den Rest auf 100 hochrechnen
  const genutzt = nacht.einschlafen ? teile : teile.filter((t) => t.name !== 'Regelmäßigkeit')
  const faktor = 100 / genutzt.reduce((s, t) => s + t.max, 0)
  return { wert: Math.round(genutzt.reduce((s, t) => s + t.punkte, 0) * faktor), teile: genutzt.map((t) => ({ ...t, punkte: Math.round(t.punkte) })) }
}

/**
 * Eine Nacht aus einem Schlaf-Eintrag von Garmin direkt (Phasen in Minuten statt einzelner Abschnitte).
 * Ohne Phasen -> null. Ohne Einschlaf-/Aufwachzeit sind diese Felder leer ('').
 */
export function nachtAusGarmin(s: { datum: string; stunden: number; tiefMin?: number; remMin?: number; leichtMin?: number; wachMin?: number; einschlafen?: string; aufwachen?: string }): Nacht | null {
  if (s.tiefMin === undefined && s.remMin === undefined && s.leichtMin === undefined) return null
  const tief = s.tiefMin ?? 0
  const rem = s.remMin ?? 0
  const kern = s.leichtMin ?? 0
  const schlafMin = tief + rem + kern || Math.round(s.stunden * 60)
  if (!schlafMin) return null
  return {
    datum: s.datum,
    einschlafen: s.einschlafen ?? '',
    aufwachen: s.aufwachen ?? '',
    minuten: { kern, tief, rem, wach: s.wachMin ?? 0, schlafend: 0, bett: 0 },
    schlafMin,
    hatPhasen: true,
  }
}

/** Farbe für einen Schlafindex: grün ab 80, gelb ab 60, sonst orange. */
export const indexFarbe = (wert: number) => (wert >= 80 ? '#30D158' : wert >= 60 ? '#FFD60A' : '#FF9F0A')

/** Tipps je Teil des Schlafindex: kurz, konkret, ohne medizinische Aussagen. */
const SCHLAF_TIPPS: Record<string, string> = {
  Dauer: 'Früher ins Bett zu gehen bringt hier am meisten.',
  'Tief + REM': 'Gleichmäßige Zeiten und abends weniger Bildschirm und Koffein können helfen.',
  Wachzeit: 'Ein kühles, dunkles Zimmer und kein Handy im Bett können helfen.',
  Regelmäßigkeit: 'Versuch, jeden Tag ungefähr zur gleichen Zeit einzuschlafen.',
}

/** Der Teil des Schlafindex mit dem größten Punktverlust (null, wenn nichts mehr als 3 Punkte verliert). */
export function groessterVerlust(index: SchlafIndex): { name: string; verlust: number; tipp: string } | null {
  let beste: { name: string; verlust: number } | null = null
  for (const t of index.teile) {
    const verlust = t.max - t.punkte
    if (verlust > (beste?.verlust ?? 0)) beste = { name: t.name, verlust }
  }
  if (!beste || beste.verlust < 3) return null
  return { ...beste, tipp: SCHLAF_TIPPS[beste.name] ?? '' }
}
