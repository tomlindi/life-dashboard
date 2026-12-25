// EMPFOHLENE SCHLAFENSZEIT: Wann solltest du heute ins Bett, damit du dein Schlafziel schaffst?
// Weckzeit (Schultage und freie Tage getrennt einstellbar) minus Schlafziel minus Einschlafdauer.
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

/** Freie Zeit von … bis (beide Tage inklusive), z. B. Fasnachtsferien oder ein beweglicher Ferientag. */
export interface FreieZeit {
  von: string
  bis: string
}

/** Schulferien Baden-Württemberg. Bewegliche Ferientage legt jede Schule selbst fest, die trägst du unter Schlaf ein. */
export const FERIEN_BW: FreieZeit[] = [
  { von: '2026-10-26', bis: '2026-10-31' },
  { von: '2026-12-23', bis: '2027-01-09' },
  { von: '2027-03-25', bis: '2027-04-03' },
  { von: '2027-05-18', bis: '2027-05-29' },
  { von: '2027-07-29', bis: '2027-09-11' },
  { von: '2027-11-02', bis: '2027-11-06' },
  { von: '2027-12-23', bis: '2028-01-08' },
  { von: '2028-04-13', bis: '2028-04-22' },
  { von: '2028-06-06', bis: '2028-06-17' },
  { von: '2028-07-27', bis: '2028-09-09' },
]

/** Ostersonntag eines Jahres (Gaußsche Osterformel, Variante von Meeus). */
export function ostern(jahr: number): string {
  const a = jahr % 19
  const b = Math.floor(jahr / 100)
  const c = jahr % 100
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return `${jahr}-${String(Math.floor(n / 31)).padStart(2, '0')}-${String((n % 31) + 1).padStart(2, '0')}`
}

/** Gesetzlicher Feiertag in Baden-Württemberg? */
export function istFeiertag(tag: string): boolean {
  if (['01-01', '01-06', '05-01', '10-03', '11-01', '12-25', '12-26'].includes(tag.slice(5))) return true
  const o = ostern(Number(tag.slice(0, 4)))
  // Karfreitag, Ostermontag, Himmelfahrt, Pfingstmontag, Fronleichnam
  return [-2, 1, 39, 50, 60].some((n) => tagPlus(o, n) === tag)
}

/** Ist der Tag ein Schultag? Mo–Fr, kein Feiertag, keine Ferien (BW) und nicht selbst als frei eingetragen. */
export const istSchultag = (tag: string, frei: FreieZeit[] = []) => {
  const w = new Date(tag + 'T12:00:00').getDay()
  return w >= 1 && w <= 5 && !istFeiertag(tag) && ![...FERIEN_BW, ...frei].some((f) => f.von <= tag && tag <= f.bis)
}

/**
 * Schlafenszeit für die Nacht von `tag` auf den nächsten Tag.
 * weckzeiten: { schule: "06:30", frei: "09:00" } · zielStunden: z. B. 8
 */
export function schlafenszeit(tag: string, weckzeiten: { schule: string; frei: string }, zielStunden: number, frei: FreieZeit[] = []): { uhr: string; weckzeit: string; morgenSchule: boolean } {
  const morgen = tagPlus(tag, 1)
  const morgenSchule = istSchultag(morgen, frei)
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
