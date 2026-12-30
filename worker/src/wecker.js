// Der Wecker: merkt sich, welche Geräte Mitteilungen wollen, und klingelt zur gestellten Zeit.
// Ein Durable Object, weil es genau einmal existiert und pünktlich geweckt werden kann (Alarm).
import { DurableObject } from 'cloudflare:workers'
import { Fehler } from './fehler.js'
import { uhr } from './uhr.js'
import { neuerSchluessel, sende } from './push.js'

const MAX_GERAETE = 5
/** Nur echte Push-Dienste (Apple, Google, Mozilla, Microsoft), damit der Worker nirgendwo sonst hin schickt. */
const PUSH_DIENST = /^(.+\.)?(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/

function pruefeAbo(a) {
  let url
  try {
    url = new URL(a.endpoint)
  } catch {
    throw new Fehler('anfrage', 400)
  }
  if (url.protocol !== 'https:' || !PUSH_DIENST.test(url.hostname) || !/^[\w-]{86,88}=*$/.test(a.keys?.p256dh ?? '') || !/^[\w-]{22}=*$/.test(a.keys?.auth ?? '')) throw new Fehler('anfrage', 400)
  return { endpoint: url.href, keys: { p256dh: a.keys.p256dh, auth: a.keys.auth } }
}
const kurz = (s, n) => String(s ?? '').slice(0, n)

export class Wecker extends DurableObject {
  async schluessel() {
    let s = await this.ctx.storage.get('schluessel')
    if (!s) await this.ctx.storage.put('schluessel', (s = await neuerSchluessel()))
    return s
  }
  async geraete() {
    return (await this.ctx.storage.get('geraete')) ?? []
  }

  async bearbeite(pfad, daten) {
    try {
      return { ok: await this.#bearbeite(pfad, daten) }
    } catch (e) {
      if (e instanceof Fehler) return { fehler: e.message, status: e.status }
      throw e
    }
  }

  async #bearbeite(pfad, daten) {
    const lager = this.ctx.storage
    if (pfad.startsWith('/uhr/')) return uhr(lager, pfad, daten)
    switch (pfad) {
      case '/push/schluessel':
        return { schluessel: (await this.schluessel()).oeffentlich }
      case '/push/an': {
        const neu = pruefeAbo(daten)
        await lager.put('geraete', [...(await this.geraete()).filter((g) => g.endpoint !== neu.endpoint), neu].slice(-MAX_GERAETE))
        return {}
      }
      case '/push/aus':
        await lager.put('geraete', (await this.geraete()).filter((g) => g.endpoint !== daten.endpoint))
        return {}
      case '/push/test':
        return { geschickt: await this.schicke({ titel: 'Life Dashboard', text: 'Mitteilungen funktionieren.', pfad: '/fokus' }) }
      case '/timer/stellen': {
        const um = Number(daten.um)
        if (!(um > Date.now() - 60_000 && um < Date.now() + 24 * 3_600_000)) throw new Fehler('anfrage', 400)
        await lager.put('timer', { titel: kurz(daten.titel, 80), text: kurz(daten.text, 160), pfad: '/fokus' })
        await lager.setAlarm(um)
        return {}
      }
      case '/timer/aus':
        await lager.deleteAlarm()
        await lager.delete('timer')
        return {}
    }
    throw new Fehler('anfrage', 404)
  }

  async schicke(nachricht) {
    const schluessel = await this.schluessel()
    const geraete = await this.geraete()
    const status = await Promise.all(geraete.map((g) => sende(g, nachricht, schluessel).catch(() => 0)))
    const weg = geraete.filter((_, i) => status[i] === 404 || status[i] === 410).map((g) => g.endpoint)
    if (weg.length) await this.ctx.storage.put('geraete', (await this.geraete()).filter((g) => !weg.includes(g.endpoint)))
    return status.filter((s) => s >= 200 && s < 300).length
  }

  async alarm() {
    const timer = await this.ctx.storage.get('timer')
    if (!timer) return
    await this.ctx.storage.delete('timer') // zuerst löschen: lieber nie doppelt klingeln
    await this.schicke(timer)
  }
}
