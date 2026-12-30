// LIFE-WORKER (Cloudflare): iCloud-Kalender, Mitteilungen und Gym auf der Uhr für das Life Dashboard, ohne Kurzbefehle.
// Einrichtung: docs/OHNE-KURZBEFEHLE.md. Braucht drei Secrets: APP_CODE, ICLOUD_MAIL, ICLOUD_PASSWORT.
import { Fehler } from './fehler.js'
import { holeKalender, holeTermin, loescheTermin, schreibeTermin } from './kalender.js'
import { UHR_PFADE, uhrCode } from './uhr.js'
export { Wecker } from './wecker.js'

const HERKUNFT = ['https://tomlindi.github.io', 'http://localhost:5173']

/** Vergleich über Hashes, damit die Antwortzeit nichts über den Code verrät. */
async function gleich(a, b) {
  const hash = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
  const [x, y] = await Promise.all([hash(a), hash(b)])
  return x.reduce((summe, v, i) => summe | (v ^ y[i]), 0) === 0
}

const KALENDER = {
  '/kalender': (env, d) => holeKalender(env, d.von, d.bis),
  '/kalender/holen': holeTermin,
  '/kalender/schreiben': schreibeTermin,
  '/kalender/loeschen': loescheTermin,
}

async function antworte(request, env) {
  if ((env.APP_CODE ?? '').trim().length < 20) throw new Fehler('einrichtung', 500)
  const code = (request.headers.get('Authorization') ?? '').replace(/^Bearer /, '')
  const pfad = new URL(request.url).pathname
  // Die Uhr hat einen eigenen Code, der nur ihre zwei Pfade öffnet
  const darf = (await gleich(code, env.APP_CODE.trim())) || (UHR_PFADE.includes(pfad) && (await gleich(code, await uhrCode(env.APP_CODE.trim()))))
  if (!darf) throw new Fehler('zugang', 401)
  if (request.method !== 'POST') throw new Fehler('anfrage', 405)
  const daten = await request.json().catch(() => null)
  if (!daten || typeof daten !== 'object') throw new Fehler('anfrage', 400)

  if (KALENDER[pfad]) {
    if (!env.ICLOUD_MAIL?.trim() || !env.ICLOUD_PASSWORT?.trim()) throw new Fehler('icloud_fehlt', 500)
    return KALENDER[pfad](env, daten)
  }
  const r = await env.WECKER.get(env.WECKER.idFromName('life')).bearbeite(pfad, daten)
  if (r.fehler) throw new Fehler(r.fehler, r.status)
  return r.ok
}

export default {
  async fetch(request, env) {
    const herkunft = request.headers.get('Origin')
    const headers = { 'Cache-Control': 'no-store', Vary: 'Origin' }
    if (HERKUNFT.includes(herkunft)) {
      headers['Access-Control-Allow-Origin'] = herkunft
      headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type'
      headers['Access-Control-Allow-Methods'] = 'POST'
      headers['Access-Control-Max-Age'] = '86400'
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    try {
      return Response.json(await antworte(request, env), { headers })
    } catch (e) {
      if (!(e instanceof Fehler)) console.error(e.name) // keine Inhalte ins Protokoll
      return Response.json({ fehler: e instanceof Fehler ? e.message : 'unbekannt' }, { status: e instanceof Fehler ? e.status : 500, headers })
    }
  },
}
