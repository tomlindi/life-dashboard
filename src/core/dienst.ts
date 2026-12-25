// LIFE-DIENST: Verbindung zum eigenen Cloudflare Worker (Ordner worker/) für iCloud-Kalender und Mitteilungen.
// Er ersetzt die Kurzbefehle „Life Sync“ (Termine) und „Life Timer“. Einrichtung: docs/OHNE-KURZBEFEHLE.md
//
// Adresse und Zugangscode liegen nur im localStorage dieses Geräts, nicht in der Datenbank und nicht im Backup.
// Das Apple-Passwort kennt nur der Worker, die App bekommt es nie zu sehen.
import { useEffect, useState } from 'react'
import { pruefeWorkerUrl } from './garmin'

export interface Dienst {
  url: string
  code: string
  letzterAbgleich?: number // ms, Kalender
  letzterFehler?: string
}

const SPEICHER = 'lifeDienst'
const GEAENDERT = 'dienst-geaendert'

export class DienstFehler extends Error {
  code: string // Kürzel vom Worker, z. B. "konflikt"; "offline" = nicht erreichbar
  constructor(code: string, text?: string) {
    super(text ?? TEXTE[code] ?? 'Das hat nicht geklappt. Versuch es später nochmal.')
    this.code = code
  }
}

const TEXTE: Record<string, string> = {
  offline: 'Dein Life-Worker ist nicht erreichbar. Prüf die Adresse und dein Internet.',
  zugang: 'Der Zugangscode stimmt nicht. Er muss derselbe sein wie APP_CODE bei Cloudflare.',
  einrichtung: 'Beim Worker fehlt APP_CODE (mindestens 20 Zeichen).',
  icloud_fehlt: 'Beim Worker fehlen ICLOUD_MAIL oder ICLOUD_PASSWORT.',
  icloud_passwort: 'Apple nimmt die Anmeldung nicht an. Prüf ICLOUD_MAIL und erstell ein neues app-spezifisches Passwort.',
  schreibschutz: 'In diesen Kalender darfst du nichts eintragen.',
  nicht_gefunden: 'Den Termin gibt es in Apple nicht mehr.',
  konflikt: 'Der Termin wurde gerade in Apple geändert.',
  limit: 'Apple bremst gerade zu viele Abfragen. Versuch es in ein paar Minuten nochmal.',
  icloud: 'iCloud antwortet gerade nicht richtig. Versuch es später nochmal.',
}

export function dienst(): Dienst | null {
  try {
    const v = JSON.parse(localStorage.getItem(SPEICHER) ?? 'null') as Dienst | null
    return v && typeof v.url === 'string' && typeof v.code === 'string' ? v : null
  } catch {
    return null
  }
}

export function setzeDienst(v: Dienst | null) {
  try {
    if (v) localStorage.setItem(SPEICHER, JSON.stringify(v))
    else localStorage.removeItem(SPEICHER)
  } catch {
    // Speicher blockiert (privater Modus)
  }
  meldeDienst()
}
export const meldeDienst = () => void window.dispatchEvent(new Event(GEAENDERT))

/** Aktuelle Verbindung, aktualisiert sich nach jedem Abgleich. */
export function useDienst(): Dienst | null {
  const [v, setV] = useState(dienst)
  useEffect(() => {
    const neu = () => setV(dienst())
    window.addEventListener(GEAENDERT, neu)
    return () => window.removeEventListener(GEAENDERT, neu)
  }, [])
  return v
}

export const pruefeDienstUrl = pruefeWorkerUrl

/** Neuer Zugangscode: 32 zufällige Zeichen ohne verwechselbare (0/O, 1/l). */
export function neuerCode(): string {
  const zeichen = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  const zahlen = new Uint32Array(32)
  crypto.getRandomValues(zahlen)
  return [...zahlen].map((n) => zeichen[n % zeichen.length]).join('')
}

/** Anfrage an den Worker. */
export async function frageDienst<T = object>(pfad: string, daten: object = {}, v = dienst()): Promise<T> {
  if (!v) throw new DienstFehler('offline', 'Der Life-Worker ist noch nicht verbunden (Mehr → Einstellungen).')
  let r: Response
  try {
    r = await fetch(v.url + pfad, { method: 'POST', headers: { Authorization: `Bearer ${v.code}`, 'Content-Type': 'application/json' }, body: JSON.stringify(daten) })
  } catch {
    throw new DienstFehler('offline')
  }
  const antwort = (await r.json().catch(() => null)) as (T & { fehler?: string }) | null
  if (!r.ok || !antwort) throw new DienstFehler(antwort?.fehler ?? 'unbekannt')
  return antwort
}
