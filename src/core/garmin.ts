// GARMIN DIREKT: holt Tageswerte, Schlaf, HRV und Aktivitäten über deinen eigenen Cloudflare Worker.
// Es ist derselbe Worker wie bei Athlete Reboot (worker/garmin-worker.js dort), mit derselben Adresse
// und demselben Zugangscode. Er erlaubt Anfragen von https://tomlindi.github.io, also auch von Life.
//
// Weg der Daten: Uhr → Garmin Connect am Handy → Garmin-Server → dein Worker → Life.
// Abgeglichen wird beim Öffnen der App und beim Zurückkehren in die App (wenn der letzte Abgleich über 5 Minuten her ist) oder per Knopf.
// Im Hintergrund läuft nichts. Alles landet lokal in der Datenbank.
//
// Adresse und Code liegen nur im localStorage dieses Geräts, nicht in der Datenbank und damit nicht im Backup.
// Die Übersetzungsfunktionen (lies…) haben keine Verbindung zur Datenbank und lassen sich einzeln testen.
import { db, type HealthWert, type Workout } from './db'
import { tagString } from './datum'
import { workoutArt } from './import'
import type { HealthArt } from './health'

const TAG_MS = 86_400_000
/** Beim ersten Abgleich so viele Tage zurück (der Worker erlaubt höchstens 31). */
export const ERSTER_ABGLEICH_TAGE = 28
/** Beim Öffnen der App nur abgleichen, wenn der letzte Abgleich länger her ist. */
export const AUTO_ABSTAND_MS = 5 * 60_000

// ---------- Verbindung (nur auf diesem Gerät) ----------

export interface GarminVerbindung {
  url: string // z. B. https://garmin.name.workers.dev
  code: string // Zugangscode (APP_CODE beim Worker)
  letzterAbgleich?: number // ms
  letzterFehler?: string
}

const SPEICHER = 'garminVerbindung'

export function garminVerbindung(): GarminVerbindung | null {
  try {
    const v = JSON.parse(localStorage.getItem(SPEICHER) ?? 'null') as GarminVerbindung | null
    return v && typeof v.url === 'string' && typeof v.code === 'string' ? v : null
  } catch {
    return null
  }
}

export function setzeGarminVerbindung(v: GarminVerbindung | null) {
  try {
    if (v) localStorage.setItem(SPEICHER, JSON.stringify(v))
    else localStorage.removeItem(SPEICHER)
  } catch {
    // Speicher blockiert (privater Modus): dann eben ohne Garmin
  }
  window.dispatchEvent(new Event('garmin-geaendert'))
}

export class GarminFehler extends Error {}

/** Prüft die Worker-Adresse. Der Code wird mitgeschickt, deshalb nur über https (oder lokal zum Testen). */
export function pruefeWorkerUrl(eingabe: string): string {
  const t = eingabe.trim()
  let url: URL
  try {
    url = new URL(/^https?:\/\//.test(t) ? t : `https://${t}`)
  } catch {
    throw new GarminFehler('Die Adresse stimmt nicht. Sie sieht etwa so aus: https://garmin.name.workers.dev')
  }
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') throw new GarminFehler('Die Adresse muss mit https:// beginnen.')
  return url.origin
}

// ---------- Abfrage beim Worker ----------

export interface GarminAntwort {
  tage?: unknown
  schlaf?: unknown
  hrv?: unknown
  aktivitaeten?: unknown
  vo2max?: unknown
  probleme?: string[]
}

const FEHLER: Record<string, string> = {
  zugang: 'Der Zugangscode stimmt nicht. Nimm denselben Code wie in Athlete Reboot (APP_CODE bei Cloudflare).',
  einrichtung: 'Beim Worker fehlen noch GARMIN_KEY oder APP_CODE (mindestens 20 Zeichen).',
  garmin_key: 'Garmin nimmt den Key nicht an. Vielleicht ist er abgelaufen: neuen Key erstellen und bei Cloudflare als GARMIN_KEY eintragen.',
  limit: 'Garmin bremst gerade zu viele Abfragen. Versuch es in ein paar Minuten nochmal.',
  zeitraum: 'Der Worker hat den Zeitraum abgelehnt.',
}

/** Zeitraum: beim ersten Mal 4 Wochen, danach ab 3 Tage vor dem letzten Abgleich (höchstens 4 Wochen). */
export function abgleichZeitraum(letzter: number | undefined, jetzt = Date.now()): { von: string; bis: string } {
  const zurueck = letzter ? Math.ceil((jetzt - letzter) / TAG_MS) + 3 : ERSTER_ABGLEICH_TAGE - 1
  const von = new Date(jetzt)
  von.setDate(von.getDate() - Math.min(ERSTER_ABGLEICH_TAGE - 1, Math.max(3, zurueck)))
  return { von: tagString(von), bis: tagString(new Date(jetzt)) }
}

async function frageWorker(v: GarminVerbindung, jetzt: number): Promise<GarminAntwort> {
  const { von, bis } = abgleichZeitraum(v.letzterAbgleich, jetzt)
  let antwort: Response
  try {
    antwort = await fetch(`${v.url}/sync?from=${von}&to=${bis}`, { headers: { Authorization: `Bearer ${v.code}` } })
  } catch {
    throw new GarminFehler('Der Worker ist nicht erreichbar. Prüf die Adresse und deine Internetverbindung.')
  }
  const daten: unknown = await antwort.json().catch(() => null)
  if (!antwort.ok) throw new GarminFehler(FEHLER[istObjekt(daten) ? String(daten.fehler) : ''] ?? `Der Abgleich hat nicht geklappt (Fehler ${antwort.status}).`)
  if (!istObjekt(daten) || !('tage' in daten)) throw new GarminFehler('Unter dieser Adresse antwortet nicht der Garmin-Worker.')
  return daten as GarminAntwort
}

// ---------- Garmins Antworten übersetzen (ohne Datenbank) ----------

type Roh = Record<string, unknown>
const istObjekt = (o: unknown): o is Roh => typeof o === 'object' && o !== null && !Array.isArray(o)

/** Erste Zahl unter einem der Pfade, z. B. "heartRate.restingValue". */
function zahlBei(o: Roh | undefined, ...pfade: string[]): number | undefined {
  for (const p of pfade) {
    let x: unknown = o
    for (const teil of p.split('.')) x = istObjekt(x) ? x[teil] : undefined
    if (typeof x === 'number' && Number.isFinite(x)) return x
  }
  return undefined
}

/** Alle Objekte mit Datum, egal wie tief Garmin sie verpackt: Tag -> Objekt. */
function nachDatum(o: unknown, aus = new Map<string, Roh>()): Map<string, Roh> {
  if (Array.isArray(o)) o.forEach((x) => nachDatum(x, aus))
  else if (istObjekt(o)) {
    const d = o.calendarDate ?? o.date
    if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d)) aus.set(d.slice(0, 10), o)
    else Object.values(o).forEach((x) => nachDatum(x, aus))
  }
  return aus
}

/** Zeitpunkt unter einem der Pfade als ISO: Garmin liefert Millisekunden (GMT) oder Text. */
function zeitBei(o: Roh | undefined, ...pfade: string[]): string | undefined {
  for (const p of pfade) {
    const x = istObjekt(o) ? o[p] : undefined
    if (typeof x === 'number' && x > 1e11) return new Date(x).toISOString()
    if (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}/.test(x)) {
      const t = Date.parse(/[zZ]|[+-]\d{2}:?\d{2}$/.test(x) ? x : `${x.replace(' ', 'T')}Z`)
      if (Number.isFinite(t)) return new Date(t).toISOString()
    }
  }
  return undefined
}

/** Garmin meldet fehlende Messungen teils als 0 oder negativ. */
const positiv = (v: number | undefined) => (v !== undefined && v > 0 ? v : undefined)

export interface GarminTag {
  tag: string
  werte: Partial<Record<HealthArt, number>>
  schlafMin?: number
  schlafScore?: number
  tiefMin?: number
  remMin?: number
  leichtMin?: number
  wachMin?: number
  nickerchenMin?: number
  einschlafen?: string // ISO
  aufwachen?: string // ISO
}

/** Tageswerte, Schlaf und HRV pro Tag. Nur Tage mit mindestens einem Wert. */
export function lieseTage(a: GarminAntwort): GarminTag[] {
  const [tage, schlaf, hrv] = [nachDatum(a.tage), nachDatum(a.schlaf), nachDatum(a.hrv)]
  const alle = [...new Set([...tage.keys(), ...schlaf.keys(), ...hrv.keys()])].sort()
  return alle
    .map((tag) => {
      const d = tage.get(tag)
      const s = schlaf.get(tag)
      const h = hrv.get(tag)
      const roh: Partial<Record<HealthArt, number | undefined>> = {
        ruhepuls: positiv(zahlBei(d, 'heartRate.restingValue', 'restingHeartRate')),
        schritte: zahlBei(d, 'movement.steps.value', 'totalSteps'),
        aktivEnergie: zahlBei(d, 'calories.burnedActive', 'activeKilocalories'),
        ruheEnergie: positiv(zahlBei(d, 'calories.burnedResting', 'bmrKilocalories')),
        stockwerke: zahlBei(d, 'movement.floorsAscended.value', 'floorsAscended'),
        distanz: (() => {
          const m = zahlBei(d, 'movement.distance.value', 'totalDistanceMeters')
          return m === undefined ? undefined : Math.round(m / 10) / 100 // m -> km
        })(),
        bodyBattery: positiv(zahlBei(d, 'bodyBattery.maxValue', 'bodyBatteryHighestValue')),
        bodyBatteryMin: positiv(zahlBei(d, 'bodyBattery.minValue', 'bodyBatteryLowestValue')),
        bodyBatteryJetzt: positiv(zahlBei(d, 'bodyBattery.latestValue', 'bodyBatteryMostRecentValue')),
        hrvNormUnten: positiv(zahlBei(h, 'baseline.balancedLow')),
        hrvNormOben: positiv(zahlBei(h, 'baseline.balancedUpper')),
        stress: positiv(zahlBei(d, 'stress.avgLevel', 'averageStressLevel')),
        hrv: positiv(zahlBei(h, 'lastNightAvg')),
        sauerstoff: positiv(zahlBei(s, 'averageSpO2Value', 'avgOxygenSaturation')),
        atemfrequenz: positiv(zahlBei(s, 'averageRespirationValue', 'avgSleepRespirationValue')),
      }
      const werte = Object.fromEntries(Object.entries(roh).filter(([, w]) => w !== undefined)) as Partial<Record<HealthArt, number>>
      const sek = positiv(zahlBei(s, 'sleepTimeSeconds'))
      const minuten = (...pfade: string[]) => {
        const x = zahlBei(s, ...pfade)
        return x === undefined || x < 0 ? undefined : Math.round(x / 60)
      }
      const ergebnis: GarminTag = {
        tag,
        werte,
        schlafMin: sek === undefined ? undefined : Math.round(sek / 60),
        schlafScore: positiv(zahlBei(s, 'sleepScores.overall.value', 'overallSleepScore.value')),
        tiefMin: minuten('deepSleepSeconds'),
        remMin: minuten('remSleepSeconds'),
        leichtMin: minuten('lightSleepSeconds'),
        wachMin: minuten('awakeSleepSeconds'),
        nickerchenMin: positiv(minuten('napTimeSeconds')),
        einschlafen: zeitBei(s, 'sleepStartTimestampGMT', 'sleepStartTimeGMT', 'sleepStartTimestamp'),
        aufwachen: zeitBei(s, 'sleepEndTimestampGMT', 'sleepEndTimeGMT', 'sleepEndTimestamp'),
      }
      // Phasen nur, wenn es überhaupt Schlaf gab (sonst wären es nur Nullen)
      if (ergebnis.schlafMin === undefined) for (const k of ['tiefMin', 'remMin', 'leichtMin', 'wachMin'] as const) delete ergebnis[k]
      return Object.fromEntries(Object.entries(ergebnis).filter(([, w]) => w !== undefined)) as unknown as GarminTag
    })
    .filter((t) => Object.keys(t.werte).length || t.schlafMin !== undefined)
}

export interface GarminAktivitaet {
  garminId: string
  art: string
  start: string // ISO
  dauerMin: number
  distanzKm?: number
  pulsSchnitt?: number
  pulsMax?: number
  zonenMin?: number[] // Minuten in Zone 1 bis 5
  trainingseffekt?: number
  garminLast?: number
  vo2max?: number
  name?: string
}

/** Startzeit einer Aktivität (GMT bevorzugt, sonst Ortszeit). */
function startVon(a: Roh): number {
  const gmt = typeof a.startTimeGMT === 'string' ? a.startTimeGMT : null
  const lokal = typeof a.startTimeLocal === 'string' ? a.startTimeLocal : null
  const text = (gmt ?? lokal ?? '').replace(' ', 'T').replace(/(\.\d+)?Z?$/, '')
  return Date.parse(gmt ? `${text}Z` : text)
}

/** Garmins Aktivitätsliste -> Aktivitäten mit App-Sportart (alle Sportarten außer motorisierten). */
export function lieseAktivitaeten(roh: unknown): GarminAktivitaet[] {
  const liste = Array.isArray(roh) ? roh : istObjekt(roh) ? (Object.values(roh).find(Array.isArray) ?? []) : []
  const aus: GarminAktivitaet[] = []
  for (const a of liste) {
    if (!istObjekt(a) || a.activityId === undefined || a.activityId === null) continue
    const typ = istObjekt(a.activityType) ? a.activityType.typeKey : a.activityType
    if (/motor/i.test(String(typ ?? ''))) continue // Motorrad, Motorboot …: kein Training
    const start = startVon(a)
    const sek = zahlBei(a, 'duration')
    if (!Number.isFinite(start) || !sek || sek < 60) continue
    const meter = positiv(zahlBei(a, 'distance'))
    const puls = positiv(zahlBei(a, 'averageHR'))
    const zonen = [1, 2, 3, 4, 5].map((z) => zahlBei(a, `hrTimeInZone_${z}`))
    const mitZonen = zonen.some((z) => z !== undefined && z > 0)
    const runde = (x: number | undefined, stellen = 0) => (x === undefined ? undefined : Math.round(x * 10 ** stellen) / 10 ** stellen)
    aus.push({
      garminId: String(a.activityId),
      art: workoutArt(String(typ ?? '')),
      start: new Date(start).toISOString(),
      dauerMin: Math.round(sek / 60),
      distanzKm: meter ? Math.round(meter / 10) / 100 : undefined,
      pulsSchnitt: puls ? Math.round(puls) : undefined,
      pulsMax: runde(positiv(zahlBei(a, 'maxHR'))),
      zonenMin: mitZonen ? zonen.map((z) => Math.round(((z ?? 0) / 60) * 10) / 10) : undefined,
      trainingseffekt: runde(positiv(zahlBei(a, 'aerobicTrainingEffect')), 1),
      garminLast: runde(positiv(zahlBei(a, 'activityTrainingLoad'))),
      vo2max: runde(positiv(zahlBei(a, 'vO2MaxValue', 'vo2MaxValue')), 1),
      name: typeof a.activityName === 'string' ? a.activityName : undefined,
    })
  }
  return aus
}

const NEUNZIG_MIN = 90 * 60_000

/**
 * Passt eine Garmin-Aktivität zu einem vorhandenen Workout (gleiche Sportart, Start höchstens 90 Minuten auseinander)?
 * Dann wird dieses ergänzt statt doppelt angelegt. Schon verknüpfte Workouts zählen nicht.
 */
export function passendesWorkout(a: GarminAktivitaet, workouts: Workout[]): Workout | undefined {
  return workouts.find((w) => !w.garminId && w.art === a.art && Math.abs(Date.parse(w.start) - Date.parse(a.start)) < NEUNZIG_MIN)
}

// ---------- In die Datenbank schreiben ----------

export interface GarminErgebnis {
  tage: number
  neueWorkouts: number
  ergaenzteWorkouts: number
  probleme: string[]
}

/** Ein Tageswert von Garmin als Health-Zeile (eine pro Art und Tag, wird beim nächsten Abgleich ersetzt). */
function healthZeile(tag: string, art: HealthArt, wert: number): HealthWert {
  return {
    id: `${art}|garmin|${tag}`,
    art,
    start: new Date(`${tag}T12:00:00`).toISOString(),
    tag,
    wert: Math.round(wert * 100) / 100,
    text: String(wert),
    bekannt: true,
    quelle: 'garmin',
  }
}

/** VO2max (Laufen) pro Tag. Garmin verpackt sie als { generic: { calendarDate, vo2MaxPreciseValue } }. */
export function lieseVo2(o: unknown, aus = new Map<string, number>()): Map<string, number> {
  if (Array.isArray(o)) o.forEach((x) => lieseVo2(x, aus))
  else if (istObjekt(o)) {
    const g = o.generic
    if (istObjekt(g) && typeof g.calendarDate === 'string') {
      const wert = positiv(zahlBei(g, 'vo2MaxPreciseValue', 'vo2MaxValue'))
      if (wert) aus.set(g.calendarDate.slice(0, 10), Math.round(wert * 10) / 10)
    } else if (!('cycling' in o)) Object.values(o).forEach((x) => lieseVo2(x, aus))
  }
  return aus
}

// ---------- Pulskurve eines Tages ----------

export interface PulsTag {
  punkte: { zeit: number; puls: number | null }[] // zeit in ms, null = Uhr nicht getragen
  min?: number
  max?: number
}

/** Der Worker ist noch der alte und kennt /puls nicht. */
export class WorkerVeraltet extends GarminFehler {}

/** Garmins Antwort -> Punkte, auf 6 Minuten gemittelt (Garmin misst etwa alle 2). Ohne Messung: null. */
export function liesePuls(roh: unknown): PulsTag | null {
  if (!istObjekt(roh) || !Array.isArray(roh.heartRateValues)) return null
  // Welche Spalte was ist, sagt Garmin selbst dazu. Üblich ist [Zeit, Puls].
  const spalte = (name: string, sonst: number) => {
    const d = Array.isArray(roh.heartRateValueDescriptors) ? roh.heartRateValueDescriptors.find((x) => istObjekt(x) && String(x.key).toLowerCase() === name) : undefined
    return istObjekt(d) && typeof d.index === 'number' ? d.index : sonst
  }
  const [z, p] = [spalte('timestamp', 0), spalte('heartrate', 1)]
  const messungen = roh.heartRateValues.filter((v): v is unknown[] => Array.isArray(v) && typeof v[z] === 'number' && typeof v[p] === 'number' && (v[p] as number) > 0).map((v) => [v[z] as number, v[p] as number] as const)
  if (!messungen.length) return null
  const FACH = 6 * 60_000
  const faecher = new Map<number, number[]>()
  for (const [zeit, puls] of messungen) faecher.set(Math.floor(zeit / FACH), [...(faecher.get(Math.floor(zeit / FACH)) ?? []), puls])
  const nr = [...faecher.keys()]
  const [von, bis] = [Math.min(...nr), Math.max(...nr)]
  const punkte = Array.from({ length: bis - von + 1 }, (_, i) => {
    const w = faecher.get(von + i)
    return { zeit: (von + i) * FACH, puls: w ? Math.round(w.reduce((a, b) => a + b, 0) / w.length) : null }
  })
  const alle = messungen.map((m) => m[1])
  return { punkte, min: positiv(zahlBei(roh, 'minHeartRate')) ?? Math.min(...alle), max: positiv(zahlBei(roh, 'maxHeartRate')) ?? Math.max(...alle) }
}

/** Holt die Pulskurve eines Tages direkt über den Worker. Gespeichert wird nichts. */
export async function holePuls(v: GarminVerbindung, tag: string): Promise<PulsTag | null> {
  let antwort: Response
  try {
    antwort = await fetch(`${v.url}/puls?date=${tag}`, { headers: { Authorization: `Bearer ${v.code}` } })
  } catch {
    throw new GarminFehler('Gerade keine Verbindung zum Worker.')
  }
  const daten: unknown = await antwort.json().catch(() => null)
  const fehler = istObjekt(daten) ? String(daten.fehler ?? '') : ''
  if (antwort.status === 404 && fehler === 'unbekannt') throw new WorkerVeraltet('Dein Worker kennt die Pulskurve noch nicht.')
  if (!antwort.ok || !istObjekt(daten)) throw new GarminFehler(FEHLER[fehler] ?? `Die Pulskurve kam nicht an (Fehler ${antwort.status}).`)
  if (daten.problem) throw new GarminFehler(`Garmin gibt die Pulskurve gerade nicht her (${String(daten.problem)}).`)
  return liesePuls(daten.puls)
}

export async function speichereGarmin(a: GarminAntwort): Promise<GarminErgebnis> {
  const tage = lieseTage(a)
  const aktivitaeten = lieseAktivitaeten(a.aktivitaeten)
  const erg: GarminErgebnis = { tage: tage.length, neueWorkouts: 0, ergaenzteWorkouts: 0, probleme: a.probleme ?? [] }

  await db.transaction('rw', [db.health, db.schritte, db.schlaf, db.workouts], async () => {
    for (const t of tage) {
      await db.health.bulkPut(Object.entries(t.werte).map(([art, wert]) => healthZeile(t.tag, art as HealthArt, wert!)))
      // Schritte und Schlaf zusätzlich in ihre Tabellen, damit die vorhandenen Seiten sie zeigen
      if (t.werte.schritte !== undefined) await db.schritte.put({ datum: t.tag, anzahl: Math.round(t.werte.schritte) })
      if (t.schlafMin !== undefined) {
        const alt = await db.schlaf.get(t.tag)
        await db.schlaf.put({
          datum: t.tag,
          stunden: Math.round((t.schlafMin / 60) * 100) / 100,
          qualitaet: alt?.qualitaet, // deine Sterne bleiben
          garminScore: t.schlafScore ?? alt?.garminScore,
          tiefMin: t.tiefMin,
          remMin: t.remMin,
          leichtMin: t.leichtMin,
          wachMin: t.wachMin,
          einschlafen: t.einschlafen,
          aufwachen: t.aufwachen,
          nickerchenMin: t.nickerchenMin ?? alt?.nickerchenMin,
          quelle: 'garmin',
        })
      } else if (t.nickerchenMin !== undefined) {
        // Nur ein Nickerchen, keine Nacht: an einen vorhandenen Eintrag hängen
        const alt = await db.schlaf.get(t.tag)
        if (alt) await db.schlaf.update(t.tag, { nickerchenMin: t.nickerchenMin })
      }
    }

    await db.health.bulkPut([...lieseVo2(a.vo2max)].map(([tag, wert]) => healthZeile(tag, 'vo2max', wert)))

    const workouts = await db.workouts.toArray()
    const bekannt = new Set(workouts.map((w) => w.garminId).filter(Boolean))
    for (const akt of aktivitaeten) {
      // VO2max aus der Aktivität als Tageswert (der letzte des Tages zählt)
      if (akt.vo2max) await db.health.put(healthZeile(tagString(new Date(akt.start)), 'vo2max', akt.vo2max))
      const extras = { pulsSchnitt: akt.pulsSchnitt, pulsMax: akt.pulsMax, zonenMin: akt.zonenMin, trainingseffekt: akt.trainingseffekt, garminLast: akt.garminLast }
      if (bekannt.has(akt.garminId)) {
        // Schon übernommen: nur die Garmin-Werte auffrischen (z. B. Zonen, die früher noch fehlten)
        const w = workouts.find((x) => x.garminId === akt.garminId)
        if (w) await db.workouts.update(w.id, extras)
        continue
      }
      const vorhanden = passendesWorkout(akt, workouts)
      if (vorhanden) {
        // Eigene Angaben (Typ, Anstrengung, Notiz) bleiben, Garmin ergänzt Dauer, Strecke und Puls
        await db.workouts.update(vorhanden.id, {
          garminId: akt.garminId,
          dauerMin: akt.dauerMin,
          dauerSek: undefined, // die Dauer der Uhr gilt
          distanzKm: vorhanden.distanzKm ?? akt.distanzKm,
          ...extras,
        })
        vorhanden.garminId = akt.garminId
        erg.ergaenzteWorkouts++
      } else {
        const neu: Workout = { id: `garmin:${akt.garminId}`, quelle: 'garmin', art: akt.art, start: akt.start, dauerMin: akt.dauerMin, distanzKm: akt.distanzKm, ...extras, garminId: akt.garminId, notiz: akt.name }
        await db.workouts.put(neu)
        workouts.push(neu)
        erg.neueWorkouts++
      }
      bekannt.add(akt.garminId)
    }
  })
  return erg
}

/** Kurzer Text für die Anzeige nach dem Abgleich. */
export function ergebnisText(e: GarminErgebnis): string {
  const teile = [`${e.tage} ${e.tage === 1 ? 'Tag' : 'Tage'} mit Werten`]
  if (e.neueWorkouts) teile.push(`${e.neueWorkouts} ${e.neueWorkouts === 1 ? 'neues Workout' : 'neue Workouts'}`)
  if (e.ergaenzteWorkouts) teile.push(`${e.ergaenzteWorkouts} ergänzt`)
  return teile.join(' · ')
}

// ---------- Abgleich ----------

let laeuft: Promise<GarminErgebnis> | null = null
/** Läuft gerade ein Abgleich? (für die Anzeige "Garmin wird aktualisiert …") */
export const garminLaeuft = () => laeuft !== null

/** Holt die Daten über den Worker und speichert sie. Merkt sich Zeitpunkt bzw. Fehler. */
export function garminAbgleich(jetzt = Date.now()): Promise<GarminErgebnis> {
  if (laeuft) return laeuft
  laeuft = (async () => {
    const v = garminVerbindung()
    if (!v) throw new GarminFehler('Garmin ist noch nicht verbunden (Mehr → Einstellungen).')
    try {
      const erg = await speichereGarmin(await frageWorker(v, jetzt))
      setzeGarminVerbindung({ ...v, letzterAbgleich: jetzt, letzterFehler: undefined })
      return erg
    } catch (e) {
      setzeGarminVerbindung({ ...v, letzterFehler: (e as Error).message })
      throw e
    }
  })().finally(() => {
    laeuft = null
    window.dispatchEvent(new Event('garmin-geaendert'))
  })
  window.dispatchEvent(new Event('garmin-geaendert'))
  return laeuft
}

/** Beim Öffnen der App: leise abgleichen, wenn verbunden und der letzte Abgleich über 5 Minuten her ist. */
export function garminAutoAbgleich() {
  const v = garminVerbindung()
  if (!v || !navigator.onLine) return
  if (v.letzterAbgleich && Date.now() - v.letzterAbgleich < AUTO_ABSTAND_MS) return
  garminAbgleich().catch(() => {
    // Fehler steht in der Verbindung und wird in den Einstellungen angezeigt
  })
}
