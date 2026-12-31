// Briefkasten zwischen Life und der Garmin-Uhr (Ordner uhr/ und uhr-training/): Pläne zur Uhr, Gym-Trainings zurück.
// Trainings bleiben hier, bis Life sie gespeichert und bestätigt hat.
import { Fehler } from './fehler.js'

const MAX_TRAININGS = 60
const MAX_ZEICHEN = 200_000

/** Diese Pfade darf die Uhr mit ihrem eigenen Code benutzen, sonst nichts (kein Kalender, keine Mitteilungen). */
export const UHR_PFADE = ['/uhr/holen', '/uhr/training', '/uhr/ausdauer']

const ZEICHEN = 'abcdefghijkmnpqrstuvwxyz23456789'
/** Der Uhr-Code wird aus dem Zugangscode berechnet (genauso in Life, gym/uhr.ts). Zurückrechnen geht nicht. */
export async function uhrCode(code) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`life-uhr:${code}`)))
  return [...h.slice(0, 16)].map((b) => ZEICHEN[b & 31]).join('')
}

export async function uhr(lager, pfad, daten) {
  if (JSON.stringify(daten).length > MAX_ZEICHEN) throw new Fehler('anfrage', 413)
  switch (pfad) {
    case '/uhr/plaene':
      if (!Array.isArray(daten.einheiten)) throw new Fehler('anfrage', 400)
      await lager.put('uhr-plaene', daten.einheiten)
      return {}
    case '/uhr/holen':
      return { einheiten: (await lager.get('uhr-plaene')) ?? [] }
    case '/uhr/ausdauer-setzen':
      if (!Array.isArray(daten.plaene)) throw new Fehler('anfrage', 400)
      await lager.put('uhr-ausdauer', daten.plaene)
      return {}
    case '/uhr/ausdauer':
      return { plaene: (await lager.get('uhr-ausdauer')) ?? [] }
    case '/uhr/training': {
      if (typeof daten.id !== 'string' || !/^[\w-]{4,40}$/.test(daten.id) || !Array.isArray(daten.u)) throw new Fehler('anfrage', 400)
      const key = `uhr-t:${daten.id}`
      // Gleiche Nummer = nochmal gesendet: überschreiben statt doppelt anlegen
      if (!(await lager.get(key)) && (await lager.list({ prefix: 'uhr-t:' })).size >= MAX_TRAININGS) throw new Fehler('voll', 507)
      await lager.put(key, daten)
      return {}
    }
    case '/uhr/trainings':
      return { trainings: [...(await lager.list({ prefix: 'uhr-t:' })).values()] }
    case '/uhr/weg':
      if (!Array.isArray(daten.ids)) throw new Fehler('anfrage', 400)
      for (const id of daten.ids.slice(0, MAX_TRAININGS)) await lager.delete(`uhr-t:${id}`)
      return {}
  }
  throw new Fehler('anfrage', 404)
}
