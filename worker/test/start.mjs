// Startet den gebauten Worker lokal (Miniflare). Alle Anfragen nach außen landen bei den Nachbauten.
import { execSync } from 'node:child_process'
import { Miniflare, Response } from 'miniflare'
import { macheIcloud } from './icloud.mjs'

export const CODE = 'test-code-mit-genug-zeichen'
export async function starte(port = 0) {
  execSync('npx wrangler deploy --dry-run --outdir .wrangler/test', { cwd: new URL('..', import.meta.url), stdio: 'ignore' })
  const icloud = macheIcloud()
  const pushes = []
  const mf = new Miniflare({
    port,
    modules: true,
    scriptPath: new URL('../.wrangler/test/index.js', import.meta.url).pathname,
    compatibilityDate: '2026-06-01',
    durableObjects: { WECKER: { className: 'Wecker', useSQLite: true } },
    bindings: { APP_CODE: CODE, ICLOUD_MAIL: 'tom@example.com', ICLOUD_PASSWORT: 'abcd-efgh-ijkl-mnop' },
    async outboundService(request) {
      const url = new URL(request.url)
      let r
      if (url.hostname.endsWith('icloud.com')) r = await icloud.antworte(request)
      else if (url.hostname === 'web.push.apple.com') {
        pushes.push({ um: Date.now(), url: request.url, headers: Object.fromEntries(request.headers), body: Buffer.from(await request.arrayBuffer()) })
        r = { status: url.pathname.includes('weg') ? 410 : 201, headers: {}, text: async () => '' }
      } else throw new Error('unerwartet: ' + request.url)
      const leer = [204, 205, 304].includes(r.status)
      return new Response(leer ? null : await r.text(), { status: r.status, headers: Object.fromEntries(r.headers.entries?.() ?? []) })
    },
  })
  const basis = String(await mf.ready)
  return { mf, icloud, pushes, basis }
}
