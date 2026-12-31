// npm test: prüft den Worker gegen ein nachgebautes iCloud und einen nachgebauten Push-Dienst.
import crypto from 'node:crypto'
import * as ece from 'http_ece'
import { CODE, starte } from './start.mjs'

let fehler = 0
function pruefe(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll)
  if (!ok) fehler++
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${ok ? '' : `  → ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`}`)
}
const { mf, icloud, pushes, basis } = await starte()
const frage = async (pfad, daten = {}, { code = CODE, origin = 'https://tomlindi.github.io', method = 'POST' } = {}) => {
  const r = await fetch(new URL(pfad, basis), { method, headers: { Authorization: `Bearer ${code}`, Origin: origin, 'Content-Type': 'application/json' }, body: method === 'POST' ? JSON.stringify(daten) : undefined })
  return { status: r.status, daten: await r.json(), cors: r.headers.get('access-control-allow-origin') }
}
const ics = (uid, titel) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:${uid}\r\nSUMMARY:${titel}\r\nDTSTART:20261226T100000Z\r\nDTEND:20261226T110000Z\r\nEND:VEVENT\r\nEND:VCALENDAR`
const ZEIT = { von: '2026-12-01T00:00:00Z', bis: '2027-02-01T00:00:00Z' }

console.log('Zugang')
pruefe('Falscher Code', await frage('/kalender', ZEIT, { code: 'falsch' }), { status: 401, daten: { fehler: 'zugang' }, cors: 'https://tomlindi.github.io' })
pruefe('Fremde Seite bekommt keine Freigabe', (await frage('/kalender', ZEIT, { origin: 'https://boese.example' })).cors, null)
pruefe('GET abgelehnt', (await frage('/kalender', {}, { method: 'GET' })).status, 405)

console.log('Kalender')
icloud.lege('/123/calendars/schule/a.ics', ics('a', 'Mathe & <Physik>'))
const k = await frage('/kalender', ZEIT)
pruefe('Kalender ohne Erinnerungen, Umlaute/Zeichen, Farbe, Schreibrecht', k.daten.kalender.map((x) => [x.name, x.farbe, x.schreibbar]), [['Privat', '#FF2968', true], ['Schule & Abi', '#1BADF8', true], ['Team', '#63DA38', false]])
pruefe('Termin kommt unverändert an', [k.daten.termine.length, k.daten.termine[0].ics === ics('a', 'Mathe & <Physik>')], [1, true])
const neu = '/123/calendars/privat/neu.ics'
pruefe('Anlegen', (await frage('/kalender/schreiben', { pfad: neu, ics: ics('neu', 'Neu') })).status, 200)
pruefe('Nochmal anlegen überschreibt nicht', (await frage('/kalender/schreiben', { pfad: neu, ics: ics('neu', 'Zwei') })).daten, { fehler: 'konflikt' })
const da = (await frage('/kalender/holen', { pfad: neu })).daten
pruefe('Ändern mit ETag', (await frage('/kalender/schreiben', { pfad: neu, ics: ics('neu', 'Drei'), etag: da.etag })).status, 200)
pruefe('Veralteter ETag wird abgelehnt', (await frage('/kalender/schreiben', { pfad: neu, ics: ics('neu', 'Vier'), etag: da.etag })).daten, { fehler: 'konflikt' })
pruefe('Schreibgeschützter Kalender', (await frage('/kalender/schreiben', { pfad: '/123/calendars/team/x.ics', ics: ics('x', 'X') })).daten, { fehler: 'schreibschutz' })
pruefe('Löschen, auch zweimal', [(await frage('/kalender/loeschen', { pfad: neu })).status, (await frage('/kalender/loeschen', { pfad: neu })).status, icloud.termine.has(neu)], [200, 200, false])
for (const boese of ['/456/calendars/x/a.ics', '/123/calendars/../principal/a.ics', '//boese.example/123/calendars/a.ics', '/123/calendars/privat/', 'https://boese.example/a.ics', '/123/calendars/%2e%2e/a.ics'])
  pruefe(`Fremder Pfad abgelehnt: ${boese}`, (await frage('/kalender/loeschen', { pfad: boese })).status, 400)

console.log('Mitteilungen')
const handy = crypto.createECDH('prime256v1')
handy.generateKeys()
const auth = crypto.randomBytes(16)
const abo = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: handy.getPublicKey('base64url'), auth: auth.toString('base64url') } }
const { schluessel } = (await frage('/push/schluessel')).daten
pruefe('Schlüssel bleibt gleich', [schluessel.length, (await frage('/push/schluessel')).daten.schluessel === schluessel], [87, true])
pruefe('Fremdes Ziel abgelehnt', (await frage('/push/an', { ...abo, endpoint: 'https://boese.example/x' })).status, 400)
await frage('/push/an', abo)
await frage('/push/an', abo)
pruefe('Test geht an ein Gerät (nicht doppelt)', (await frage('/push/test')).daten, { geschickt: 1 })
const lies = (p) => JSON.parse(ece.decrypt(p.body, { version: 'aes128gcm', privateKey: handy, authSecret: auth }).toString())
pruefe('Handy kann die Nachricht entschlüsseln', lies(pushes[0]).titel, 'Life Dashboard')
const [, jwt, key] = pushes[0].headers.authorization.match(/^vapid t=(.+), k=(.+)$/)
const [kopf, inhalt, sig] = jwt.split('.')
const roh = Buffer.from(key, 'base64url')
const pub = crypto.createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: roh.subarray(1, 33).toString('base64url'), y: roh.subarray(33).toString('base64url') } })
pruefe('Unterschrift gültig, Empfänger stimmt', [crypto.verify('sha256', Buffer.from(`${kopf}.${inhalt}`), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')), JSON.parse(Buffer.from(inhalt, 'base64url')).aud, key === schluessel], [true, 'https://web.push.apple.com', true])

const warte = (ms) => new Promise((r) => setTimeout(r, ms))
pushes.length = 0
const um = Date.now() + 1500
await frage('/timer/stellen', { um, titel: 'Fokus fertig', text: 'Zeit für eine Pause.' })
await warte(2600)
pruefe('Timer klingelt einmal, pünktlich', [pushes.length, lies(pushes[0]).titel, Math.abs(pushes[0].um - um) < 600], [1, 'Fokus fertig', true])
await frage('/timer/stellen', { um: Date.now() + 1000, titel: 'x' })
await frage('/timer/aus')
await warte(1700)
pruefe('Abgebrochener Timer klingelt nicht', pushes.length, 1)
await frage('/push/aus', { endpoint: abo.endpoint })
await frage('/push/an', { ...abo, endpoint: 'https://web.push.apple.com/weg' })
pruefe('Abgemeldetes Gerät fliegt raus', [(await frage('/push/test')).daten, (await frage('/push/test')).daten, pushes.length], [{ geschickt: 0 }, { geschickt: 0 }, 2])

console.log('Gym auf der Uhr')
const { uhrCode } = await import('../src/uhr.js')
const alsUhr = { code: await uhrCode(CODE), origin: '' }
pruefe('Uhr-Code: 16 Zeichen', /^[a-km-np-z2-9]{16}$/.test(alsUhr.code), true)
await frage('/uhr/plaene', { einheiten: [{ k: 'p:1' }] })
pruefe('Uhr holt die Pläne', (await frage('/uhr/holen', {}, alsUhr)).daten, { einheiten: [{ k: 'p:1' }] })
pruefe('Uhr-Code öffnet sonst nichts', [(await frage('/kalender', ZEIT, alsUhr)).status, (await frage('/uhr/plaene', { einheiten: [] }, alsUhr)).status, (await frage('/uhr/trainings', {}, alsUhr)).status, (await frage('/push/test', {}, alsUhr)).status], [401, 401, 401, 401])
await frage('/uhr/ausdauer-setzen', { plaene: [{ a: 5 }] })
pruefe('Uhr holt die Ausdauer-Pläne, Gym bleibt', [(await frage('/uhr/ausdauer', {}, alsUhr)).daten, (await frage('/uhr/holen', {}, alsUhr)).daten], [{ plaene: [{ a: 5 }] }, { einheiten: [{ k: 'p:1' }] }])
pruefe('Uhr darf Ausdauer-Pläne nicht ändern', (await frage('/uhr/ausdauer-setzen', { plaene: [] }, alsUhr)).status, 401)
await frage('/uhr/training', { id: 'u1234', u: [] }, alsUhr)
await frage('/uhr/training', { id: 'u1234', u: [1] }, alsUhr)
pruefe('Nochmal gesendet bleibt ein Training', (await frage('/uhr/trainings')).daten, { trainings: [{ id: 'u1234', u: [1] }] })
await frage('/uhr/weg', { ids: ['u1234'] })
pruefe('Bestätigt = weg', (await frage('/uhr/trainings')).daten, { trainings: [] })
pruefe('Kaputtes abgelehnt', [(await frage('/uhr/training', { id: '../x', u: [] }, alsUhr)).status, (await frage('/uhr/plaene', {})).status, (await frage('/uhr/quatsch')).status], [400, 400, 404])

await mf.dispose()
console.log(fehler ? `\n✗ ${fehler} fehlgeschlagen` : '\n✓ Alles bestanden')
process.exit(fehler ? 1 : 0)
