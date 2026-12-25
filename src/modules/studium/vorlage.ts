// Farben und Status im Bereich Studium.
import type { StudiumStatus } from '../../core/db'

export const FARBE = '#7aa2ff'

export const STATUS: StudiumStatus[] = ['Idee', 'Recherche', 'Angefragt', 'Beworben', 'Gespräch', 'Zusage', 'Absage']

/** Farbe pro Status: grau am Anfang, blau unterwegs, grün bei Zusage, rot bei Absage. */
export function statusFarbe(s: StudiumStatus) {
  if (s === 'Zusage') return '#30d158'
  if (s === 'Absage') return '#ff453a'
  if (s === 'Beworben' || s === 'Gespräch') return FARBE
  if (s === 'Angefragt') return '#ff9f0a'
  return '#8e8e93'
}
