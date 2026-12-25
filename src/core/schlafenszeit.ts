// EMPFOHLENE SCHLAFENSZEIT: Wann solltest du heute ins Bett, damit du dein Schlafziel schaffst?
// Weckzeit (Schultage und Wochenende getrennt einstellbar) minus Schlafziel minus Einschlafdauer.
// Diese Datei rechnet nur (ohne Datenbank), siehe scripts/test-import.
import { tagPlus } from './datum'

/** Minuten, die man im Schnitt zum Einschlafen braucht. */
export const EINSCHLAFDAUER_MIN = 15

/** "06:30" -> 390 Minuten nach Mitternacht (ungültig -> null). */
export function minutenAus(uhr: string): number | null {
  const m = uhr.match(/^(\d{1,2}):(\d{2})$/)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  return h < 24 && min < 60 ? h * 60 + min : null
}

/** 1365 -> "22:45" (auch über Mitternacht hinweg, z. B. -30 -> "23:30"). */
export function uhrAus(minuten: number): string {
  const m = ((Math.round(minuten) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** Ist der Tag ein Schultag (Mo–Fr)? Ferien kennt die App nicht. */
export const istSchultag = (tag: string) => {
  const w = new Date(tag + 'T12:00:00').getDay()
  return w >= 1 && w <= 5
}

/**
 * Schlafenszeit für die Nacht von `tag` auf den nächsten Tag.
 * weckzeiten: { schule: "06:30", frei: "09:00" } · zielStunden: z. B. 8
 */
export function schlafenszeit(tag: string, weckzeiten: { schule: string; frei: string }, zielStunden: number): { uhr: string; weckzeit: string; morgenSchule: boolean } {
  const morgen = tagPlus(tag, 1)
  const morgenSchule = istSchultag(morgen)
  const weckzeit = morgenSchule ? weckzeiten.schule : weckzeiten.frei
  const weck = minutenAus(weckzeit) ?? 7 * 60
  return { uhr: uhrAus(weck - zielStunden * 60 - EINSCHLAFDAUER_MIN), weckzeit: uhrAus(weck), morgenSchule }
}

/** Ø Uhrzeit mehrerer ISO-Zeitpunkte (z. B. Aufwachen), richtig auch über Mitternacht. Leer -> null. */
export function schnittUhrzeit(isos: string[]): string | null {
  if (!isos.length) return null
  // Um 12 Uhr verschoben mitteln, damit 23:50 und 00:10 nicht 12:00 ergeben
  const ab12 = isos.map((i) => {
    const d = new Date(i)
    return (d.getHours() * 60 + d.getMinutes() + 720) % 1440
  })
  return uhrAus(ab12.reduce((s, m) => s + m, 0) / ab12.length - 720)
}
