// ICLOUD-KALENDER DIREKT (ohne Kurzbefehl), über den eigenen Life-Worker (core/dienst.ts).
//
//   • Abgleich: erst eigene Änderungen senden, dann alle Termine holen (60 Tage zurück bis gut ein Jahr voraus).
//   • Änderungen in Life landen in einer Warteschlange und werden sofort gesendet. Ohne Internet bleiben sie dort.
//   • Gelöscht wird in Life nur, was aus einem iCloud-Kalender kam. Termine aus anderen Quellen bleiben unberührt.
import { db, holeEinstellung, setzeEinstellung, type Termin } from './db'
import { importierteTerminId, terminId, type AppleAktion } from './apple'
import { neueId, tagPlus, heute } from './datum'
import { DienstFehler, dienst, frageDienst, setzeDienst } from './dienst'
import type { IcsTermin, NeuerTermin } from './ics'
import { vergibKalenderFarben } from '../modules/kalender/farben'

const TAGE_ZURUECK = 60
const TAGE_VORAUS = 400
const AUTO_ABSTAND_MS = 5 * 60_000

export interface ICloudKalender {
  pfad: string
  name: string
  farbe?: string
  schreibbar: boolean
}
/** Bekannte iCloud-Kalender (leer = nicht verbunden) und der Kalender für neue Termine */
export const ICLOUD_KALENDER = 'icloudKalender'
export const ICLOUD_ZIEL = 'icloudZiel'
const WARTESCHLANGE = 'icloudWarteschlange'

interface Aktion {
  id: string
  art: 'neu' | 'aendern' | 'loeschen'
  pfad: string // bei "neu": der künftige Pfad
  uid?: string // für einen neu anzulegenden Termin
  vorkommen?: string // nur dieses Vorkommen einer Serie
  termin?: NeuerTermin
}

/** Ist der iCloud-Kalender verbunden? Dann läuft für Termine nichts mehr über den Kurzbefehl. */
export const icloudAn = async () => dienst() !== null && (await holeEinstellung<ICloudKalender[]>(ICLOUD_KALENDER, [])).length > 0

const einreihen = async (...neu: Aktion[]) => setzeEinstellung(WARTESCHLANGE, [...(await holeEinstellung<Aktion[]>(WARTESCHLANGE, [])), ...neu])
export const offeneAenderungen = async () => (await holeEinstellung<Aktion[]>(WARTESCHLANGE, [])).length

// ---------- Ändern in Life ----------

const fuerIcs = (t: Omit<Termin, 'id' | 'quelle'>): NeuerTermin => ({ titel: t.titel, start: t.start, ende: t.ende, ganztaegig: t.ganztaegig, ort: t.ort, notiz: t.notiz })
const ordner = (pfad: string) => pfad.slice(0, pfad.lastIndexOf('/') + 1)

/** Termin anlegen oder ändern: sofort in Life, dann in iCloud. */
export async function speichereICloudTermin(neu: Omit<Termin, 'id' | 'quelle'>, alt?: Termin) {
  const kalender = await holeEinstellung<ICloudKalender[]>(ICLOUD_KALENDER, [])
  await db.transaction('rw', db.termine, db.einstellungen, async () => {
    if (alt) await db.termine.delete(alt.id)
    let icloud = alt?.icloud
    let name = alt?.kalender
    if (alt?.icloud && !alt.icloud.vorkommen) {
      await einreihen({ id: neueId(), art: 'aendern', pfad: alt.icloud.pfad, termin: fuerIcs(neu) })
    } else {
      // Neu, oder ein einzelnes Vorkommen einer Serie: das wird aus der Serie gestrichen und als eigener Termin angelegt
      const zielName = neu.kalender ?? alt?.kalender ?? (await holeEinstellung<string | null>(ICLOUD_ZIEL, null))
      const schreibbar = kalender.filter((k) => k.schreibbar)
      const ziel = kalender.find((k) => alt?.icloud && k.pfad === ordner(alt.icloud.pfad)) ?? schreibbar.find((k) => k.name === zielName) ?? schreibbar[0]
      if (!ziel) throw new DienstFehler('schreibschutz')
      const uid = neueId().toUpperCase()
      const pfad = `${ziel.pfad}${uid}.ics`
      const aktionen: Aktion[] = [{ id: neueId(), art: 'neu', pfad, uid, termin: fuerIcs(neu) }]
      if (alt?.icloud) aktionen.push({ id: neueId(), art: 'loeschen', pfad: alt.icloud.pfad, vorkommen: alt.icloud.vorkommen })
      await einreihen(...aktionen)
      icloud = { pfad }
      name = ziel.name
    }
    await db.termine.put({ ...alt, ...neu, kalender: name, icloud, id: importierteTerminId(neu.titel, neu.start, name), quelle: 'kalender', sync: 'ausstehend' })
  })
  void icloudAbgleich().catch(() => {}) // Fehler steht in den Einstellungen und am ↻
}

export async function loescheICloudTermin(t: Termin) {
  await db.transaction('rw', db.termine, db.einstellungen, async () => {
    await db.termine.delete(t.id)
    if (t.icloud) await einreihen({ id: neueId(), art: 'loeschen', pfad: t.icloud.pfad, vorkommen: t.icloud.vorkommen })
  })
  void icloudAbgleich().catch(() => {})
}

// ---------- Senden ----------

const holeIcs = (pfad: string) => frageDienst<{ ics: string; etag: string | null }>('/kalender/holen', { pfad })

/** Liest den aktuellen Stand, ändert ihn und schreibt zurück. Hat Apple dazwischen etwas geändert: nochmal von vorn. */
async function aendereDatei(pfad: string, fn: (ics: string) => string | null) {
  for (let versuch = 0; ; versuch++) {
    const { ics, etag } = await holeIcs(pfad)
    const neu = fn(ics)
    try {
      if (neu === null) await frageDienst('/kalender/loeschen', { pfad })
      else await frageDienst('/kalender/schreiben', { pfad, ics: neu, etag })
      return
    } catch (e) {
      if (!(e instanceof DienstFehler && e.code === 'konflikt') || versuch >= 2) throw e
    }
  }
}

async function sende(a: Aktion) {
  const { aendereIcs, neuesIcs, ohneVorkommen } = await import('./ics')
  try {
    if (a.art === 'neu') await frageDienst('/kalender/schreiben', { pfad: a.pfad, ics: neuesIcs(a.uid!, a.termin!) })
    else if (a.art === 'aendern') await aendereDatei(a.pfad, (ics) => aendereIcs(ics, a.termin!))
    else if (a.vorkommen) await aendereDatei(a.pfad, (ics) => ohneVorkommen(ics, a.vorkommen!))
    else await frageDienst('/kalender/loeschen', { pfad: a.pfad })
  } catch (e) {
    // Diese Fehler gehen durch Wiederholen nicht weg: die Änderung gilt als erledigt, der Abgleich zeigt danach Apples Stand
    const endgueltig = e instanceof DienstFehler && (e.code === 'nicht_gefunden' || (a.art === 'neu' && e.code === 'konflikt'))
    if (!endgueltig) throw e
  }
}

/** Alles aus der Warteschlange der Reihe nach senden. Erst nach Erfolg wird ein Eintrag entfernt. */
async function sendeAlles() {
  let gesperrt: DienstFehler | null = null
  for (;;) {
    const [a] = await holeEinstellung<Aktion[]>(WARTESCHLANGE, [])
    if (!a) break
    try {
      await sende(a)
    } catch (e) {
      // Schreibgeschützt klappt auch später nicht: verwerfen und am Ende melden, sonst hinge alles dahinter fest
      if (!(e instanceof DienstFehler && (e.code === 'schreibschutz' || e.code === 'anfrage'))) throw e
      gesperrt = e
    }
    await db.transaction('rw', db.einstellungen, async () => {
      await setzeEinstellung(WARTESCHLANGE, (await holeEinstellung<Aktion[]>(WARTESCHLANGE, [])).filter((x) => x.id !== a.id))
    })
  }
  return gesperrt
}

// ---------- Holen ----------

interface Antwort {
  kalender: ICloudKalender[]
  termine: { kalender: string; pfad: string; ics: string }[]
}
export type ICloudTermin = IcsTermin & { pfad: string; kalender: string }

/** Übernimmt Apples Stand in die Datenbank. Liefert false, wenn inzwischen in Life etwas geändert wurde (dann nochmal). */
export async function uebernimm(kalender: ICloudKalender[], termine: ICloudTermin[], von: string, bis: string, unlesbar: ReadonlySet<string> = new Set()): Promise<boolean> {
  const vorher = await holeEinstellung<ICloudKalender[]>(ICLOUD_KALENDER, [])
  const ok = await db.transaction('rw', db.termine, db.einstellungen, async () => {
    if (await offeneAenderungen()) return false
    // Kalender, die es in iCloud gibt oder gab: nur deren Termine darf der Abgleich löschen
    const namen = new Set([...kalender, ...vorher].map((k) => k.name))
    const lokal = await db.termine.toArray()
    const nachId = new Map(lokal.map((t) => [t.id, t]))
    const nachIcloud = new Map(lokal.filter((t) => t.icloud).map((t) => [`${t.icloud!.pfad}|${t.icloud!.vorkommen ?? ''}`, t]))
    const neu = new Map<string, Termin>()
    const ersetzt = new Set<string>()
    for (const t of termine) {
      const id = importierteTerminId(t.titel, t.start, t.kalender)
      const inLife = nachId.get(terminId(t.titel, t.start)) // früher in Life angelegt, noch ohne Kalender
      const alt = nachId.get(id) ?? nachIcloud.get(`${t.pfad}|${t.vorkommen ?? ''}`) ?? inLife
      if (inLife) ersetzt.add(inLife.id)
      if (neu.has(id)) continue
      neu.set(id, {
        id,
        quelle: 'kalender',
        titel: t.titel,
        start: t.start,
        ende: t.ende,
        ort: t.ort,
        notiz: t.notiz,
        ganztaegig: t.ganztaegig,
        kalender: t.kalender,
        icloud: { pfad: t.pfad, vorkommen: t.vorkommen },
        zielId: alt?.zielId, // Zuordnung zu Ziel/Projekt bleibt erhalten
        projektId: alt?.projektId,
      })
    }
    const weg = lokal.filter(
      (t) => !neu.has(t.id) && (ersetzt.has(t.id) || (t.quelle === 'kalender' && t.start < bis && (t.ende ?? t.start) >= von && (t.icloud ? !unlesbar.has(t.icloud.pfad) : namen.has(t.kalender ?? '')))),
    )
    await db.termine.bulkDelete(weg.map((t) => t.id))
    await db.termine.bulkPut([...neu.values()])
    await setzeEinstellung(ICLOUD_KALENDER, kalender)
    return true
  })
  if (ok) await vergibKalenderFarben(kalender.map((k) => k.name))
  return ok
}

/**
 * Beim ersten Mal: Änderungen, die noch auf den Kurzbefehl warten, für iCloud übernehmen.
 * Der Kurzbefehl kennt Termine nur über Titel + Start, deshalb wird hier in Apples Stand danach gesucht.
 */
async function uebernimmAlteWarteschlange(kalender: ICloudKalender[], termine: ICloudTermin[]) {
  const alle = await holeEinstellung<AppleAktion[]>('appleWarteschlange', [])
  const meine = alle.filter((a) => a.typ === 'termin')
  if (!meine.length) return false
  const ziel = kalender.find((k) => k.schreibbar)
  const aktionen: Aktion[] = []
  for (const a of meine) {
    const start = a.loeschen && new Date(a.loeschen.start).toISOString()
    const da = a.loeschen && termine.find((t) => t.titel === a.loeschen!.titel && t.start === start)
    if (a.neu && da && !da.vorkommen) aktionen.push({ id: neueId(), art: 'aendern', pfad: da.pfad, termin: a.neu })
    else {
      const gibtSchon = a.neu && termine.some((t) => t.titel === a.neu!.titel && t.start === new Date(a.neu!.start).toISOString())
      const ordnerPfad = da ? ordner(da.pfad) : ziel?.pfad
      const uid = neueId().toUpperCase()
      if (a.neu && !gibtSchon && ordnerPfad) aktionen.push({ id: neueId(), art: 'neu', pfad: `${ordnerPfad}${uid}.ics`, uid, termin: a.neu })
      if (da) aktionen.push({ id: neueId(), art: 'loeschen', pfad: da.pfad, vorkommen: da.vorkommen })
    }
  }
  await db.transaction('rw', db.einstellungen, async () => {
    await einreihen(...aktionen)
    await setzeEinstellung('appleWarteschlange', alle.filter((a) => a.typ !== 'termin'))
  })
  return aktionen.length > 0
}

let laeuft: Promise<number> | null = null
let nochmal = false
export const icloudLaeuft = () => laeuft !== null

/** Abgleich mit iCloud. Liefert die Anzahl der Termine. Läuft schon einer, wird danach nochmal abgeglichen. */
export function icloudAbgleich(): Promise<number> {
  if (laeuft) {
    nochmal = true
    return laeuft
  }
  laeuft = (async () => {
    try {
      let anzahl = 0
      let gesperrt: DienstFehler | null = null
      for (let runde = 0; runde < 6; runde++) {
        nochmal = false
        gesperrt = (await sendeAlles()) ?? gesperrt
        const von = new Date(`${tagPlus(heute(), -TAGE_ZURUECK)}T00:00:00`).toISOString()
        const bis = new Date(`${tagPlus(heute(), TAGE_VORAUS)}T00:00:00`).toISOString()
        const [antwort, { liesIcs }] = await Promise.all([frageDienst<Antwort>('/kalender', { von, bis }), import('./ics')])
        const name = new Map(antwort.kalender.map((k) => [k.pfad, k.name]))
        const unlesbar = new Set<string>()
        const termine = antwort.termine.flatMap((t) => {
          try {
            return liesIcs(t.ics, von, bis).map((x): ICloudTermin => ({ ...x, pfad: t.pfad, kalender: name.get(t.kalender) ?? 'Kalender' }))
          } catch {
            unlesbar.add(t.pfad) // eine kaputte Datei darf den Rest nicht aufhalten
            return []
          }
        })
        anzahl = termine.length
        if (await uebernimmAlteWarteschlange(antwort.kalender, termine)) continue
        if ((await uebernimm(antwort.kalender, termine, von, bis, unlesbar)) && !nochmal) break
      }
      const v = dienst()
      if (v) setzeDienst({ ...v, letzterAbgleich: Date.now(), letzterFehler: gesperrt?.message })
      return anzahl
    } catch (e) {
      const v = dienst()
      if (v) setzeDienst({ ...v, letzterFehler: (e as Error).message })
      throw e
    }
  })().finally(() => {
    laeuft = null
    window.dispatchEvent(new Event('dienst-geaendert'))
  })
  window.dispatchEvent(new Event('dienst-geaendert'))
  return laeuft
}

/** Beim Öffnen der App: leise abgleichen, wenn der letzte Abgleich über 5 Minuten her ist oder etwas wartet. */
export async function icloudAutoAbgleich() {
  const v = dienst()
  if (!v || !navigator.onLine || !(await icloudAn())) return
  if (v.letzterAbgleich && Date.now() - v.letzterAbgleich < AUTO_ABSTAND_MS && !(await offeneAenderungen())) return
  await icloudAbgleich().catch(() => {})
}

/** Trennen: Die Termine bleiben in Life, der Kurzbefehl übernimmt wieder. */
export async function trenneICloud() {
  setzeDienst(null)
  await setzeEinstellung(ICLOUD_KALENDER, [])
  await setzeEinstellung(WARTESCHLANGE, [])
  await db.termine.filter((t) => !!t.icloud).modify({ icloud: undefined })
}
