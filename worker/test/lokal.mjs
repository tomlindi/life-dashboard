// Worker mit nachgebautem iCloud auf Port 8787 starten, um die App lokal auszuprobieren.
// http://localhost:8788 zeigt den Stand: Termine in "iCloud" und verschickte Mitteilungen.
import http from 'node:http'
import { CODE, starte } from './start.mjs'
const { icloud, pushes } = await starte(8787)
let aus = false
const antworte = icloud.antworte
icloud.antworte = (r) => (aus ? Promise.resolve(new Response('', { status: 503 })) : antworte(r))
http
  .createServer(async (req, res) => {
    let body = ''
    for await (const t of req) body += t
    if (req.url === '/lege') Object.entries(JSON.parse(body)).forEach(([p, ics]) => icloud.lege(p, ics))
    if (req.url === '/loesche') icloud.termine.delete(body)
    if (req.url === '/aus') aus = body === 'ja'
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.end(JSON.stringify({ termine: Object.fromEntries([...icloud.termine].map(([p, v]) => [p, v.ics])), pushes: pushes.map((p) => p.um) }))
  })
  .listen(8788)
console.log('bereit', CODE)
