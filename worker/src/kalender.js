// iCloud-Kalender über CalDAV. Der Worker reicht die Termine als iCalendar-Text (ICS) durch und speichert nichts.
// Gerechnet (Serien, Zeitzonen) wird in der App, siehe src/core/ics.ts.
import { Fehler } from './fehler.js'

const START = 'https://caldav.icloud.com/'
const MAX_ICS = 200_000

// ---------- XML ----------

const ENTITAET = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }
const klartext = (s) =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>|&(#x[0-9a-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (_, cdata, e) => {
    if (cdata !== undefined) return cdata
    if (e[0] !== '#') return ENTITAET[e.toLowerCase()]
    return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
  })
/** Inhalt aller Elemente mit diesem Namen, egal mit welchem Namensraum-Kürzel. */
const alle = (xml, name) => [...xml.matchAll(new RegExp(`<(?:[\\w-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`, 'g'))].map((m) => m[1])
const erstes = (xml, name) => alle(xml, name)[0]
const hat = (xml, name) => new RegExp(`<(?:[\\w-]+:)?${name}[\\s/>]`).test(xml)

const KOPF = '<?xml version="1.0" encoding="utf-8"?>'
const RAUM = 'xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:a="http://apple.com/ns/ical/"'

// ---------- Anfragen ----------

/** Nur zu iCloud: Adressen kommen aus den Antworten von Apple und dürfen nirgendwo anders hin führen. */
function icloudUrl(pfad, basis) {
  const url = new URL(pfad, basis)
  if (url.protocol !== 'https:' || !/(^|\.)icloud\.com$/.test(url.hostname)) throw new Fehler('icloud', 502)
  return url
}

async function frage(env, url, method, { body, headers = {}, ok = [] } = {}) {
  const roh = new TextEncoder().encode(`${env.ICLOUD_MAIL.trim()}:${env.ICLOUD_PASSWORT.trim()}`)
  const r = await fetch(url, {
    method,
    body,
    redirect: 'manual',
    headers: { Authorization: `Basic ${btoa(String.fromCharCode(...roh))}`, 'User-Agent': 'life-dashboard/1.0', ...(body && !headers['Content-Type'] ? { 'Content-Type': 'application/xml; charset=utf-8' } : {}), ...headers },
  })
  if (r.ok || ok.includes(r.status)) return r
  if (r.status === 401 || r.status === 403) throw new Fehler(method === 'PROPFIND' ? 'icloud_passwort' : 'schreibschutz', 502)
  if (r.status === 404) throw new Fehler('nicht_gefunden', 404)
  if (r.status === 412) throw new Fehler('konflikt', 409)
  if (r.status === 429 || r.status === 503) throw new Fehler('limit', 503)
  throw new Fehler('icloud', 502)
}
const propfind = async (env, url, tiefe, props) => (await frage(env, url, 'PROPFIND', { headers: { Depth: String(tiefe) }, body: `${KOPF}<d:propfind ${RAUM}><d:prop>${props}</d:prop></d:propfind>` })).text()

// Der Ort der Kalender bleibt nur im Arbeitsspeicher (spart zwei Abfragen pro Abgleich)
let zuhause = null

async function kalenderOrt(env) {
  if (zuhause?.mail === env.ICLOUD_MAIL && zuhause.passwort === env.ICLOUD_PASSWORT) return zuhause.url
  const a = erstes(await propfind(env, START, 0, '<d:current-user-principal/>'), 'current-user-principal')
  const ich = a && erstes(a, 'href')
  if (!ich) throw new Fehler('icloud', 502)
  const principal = icloudUrl(klartext(ich).trim(), START)
  const b = erstes(await propfind(env, principal, 0, '<c:calendar-home-set/>'), 'calendar-home-set')
  const home = b && erstes(b, 'href')
  if (!home) throw new Fehler('icloud', 502)
  const url = icloudUrl(klartext(home).trim(), principal)
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  zuhause = { mail: env.ICLOUD_MAIL, passwort: env.ICLOUD_PASSWORT, url }
  return url
}

/** Pfad eines Termins prüfen: muss in den eigenen Kalendern liegen und auf .ics enden. */
async function terminUrl(env, pfad) {
  const ort = await kalenderOrt(env)
  if (typeof pfad !== 'string' || !/^\/[^/\\]/.test(pfad)) throw new Fehler('anfrage', 400)
  const url = icloudUrl(pfad, ort)
  if (url.host !== ort.host || !url.pathname.startsWith(ort.pathname) || !url.pathname.endsWith('.ics') || url.search || /%2f|%2e%2e/i.test(url.pathname)) throw new Fehler('anfrage', 400)
  return url
}

// ---------- Kalender und Termine ----------

async function kalenderListe(env) {
  const ort = await kalenderOrt(env)
  const xml = await propfind(env, ort, 1, '<d:displayname/><d:resourcetype/><d:current-user-privilege-set/><a:calendar-color/><c:supported-calendar-component-set/>')
  return alle(xml, 'response').flatMap((r) => {
    const typ = erstes(r, 'resourcetype') ?? ''
    // Nur echte Kalender, keine Erinnerungen (VTODO), keinen Posteingang
    if (!hat(typ, 'calendar') || (hat(r, 'supported-calendar-component-set') && !/name=["']VEVENT["']/.test(r))) return []
    const rechte = erstes(r, 'current-user-privilege-set')
    const url = icloudUrl(klartext(erstes(r, 'href') ?? '').trim(), ort)
    return [{ pfad: url.pathname, name: klartext(erstes(r, 'displayname') ?? '').trim() || 'Kalender', farbe: klartext(erstes(r, 'calendar-color') ?? '').trim().slice(0, 7), schreibbar: !rechte || hat(rechte, 'write') || hat(rechte, 'write-content') || hat(rechte, 'all') }]
  })
}

const utc = (s) => {
  const t = Date.parse(s ?? '')
  if (Number.isNaN(t)) throw new Fehler('zeitraum', 400)
  return new Date(t).toISOString().replace(/[-:]|\.\d+/g, '')
}

export async function holeKalender(env, von, bis) {
  const [a, b] = [utc(von), utc(bis)]
  if (a >= b || Date.parse(bis) - Date.parse(von) > 800 * 86_400_000) throw new Fehler('zeitraum', 400)
  const ort = await kalenderOrt(env)
  const kalender = await kalenderListe(env)
  const body = `${KOPF}<c:calendar-query ${RAUM}><d:prop><d:getetag/><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="${a}" end="${b}"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>`
  const listen = await Promise.all(
    kalender.map(async (k) => {
      const xml = await (await frage(env, icloudUrl(k.pfad, ort), 'REPORT', { headers: { Depth: '1' }, body })).text()
      return alle(xml, 'response').flatMap((r) => {
        const ics = erstes(r, 'calendar-data')
        return ics ? [{ kalender: k.pfad, pfad: icloudUrl(klartext(erstes(r, 'href')).trim(), ort).pathname, ics: klartext(ics) }] : []
      })
    }),
  )
  return { kalender, termine: listen.flat() }
}

export async function holeTermin(env, { pfad }) {
  const r = await frage(env, await terminUrl(env, pfad), 'GET')
  return { ics: await r.text(), etag: r.headers.get('ETag') }
}

/** Mit etag: ändern (nur wenn inzwischen niemand anders geändert hat). Ohne: neu anlegen, nie überschreiben. */
export async function schreibeTermin(env, { pfad, ics, etag }) {
  if (typeof ics !== 'string' || ics.length > MAX_ICS || !ics.startsWith('BEGIN:VCALENDAR')) throw new Fehler('anfrage', 400)
  await frage(env, await terminUrl(env, pfad), 'PUT', { body: ics, headers: { 'Content-Type': 'text/calendar; charset=utf-8', ...(etag ? { 'If-Match': String(etag) } : { 'If-None-Match': '*' }) } })
  return {}
}

export async function loescheTermin(env, { pfad }) {
  await frage(env, await terminUrl(env, pfad), 'DELETE', { ok: [404, 410] }) // schon weg ist auch gut
  return {}
}
