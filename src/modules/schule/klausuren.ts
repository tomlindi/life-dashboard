// Kleine Helfer rund um Klausuren (gemeinsam genutzt von der Schule-Seite und den Fachseiten).
import type { Fach } from '../../core/db'

/** Erkennt Klausuren in importierten Kalenderterminen. */
const FAECHER = 'mathe(?:matik)?|deutsch|englisch|franz(?:ö|oe)sisch|spanisch|latein|physik|chemie|bio(?:logie)?|geschichte|wirtschaft|gemeinschaftskunde|geo(?:graphie|grafie)?|ethik|religion|informatik'
/** "Klausur", "Prüfung", "Klassenarbeit", "Mathe-Arbeit", "Arbeit Chemie", aber nicht "Gartenarbeit" */
const KLAUSUR = new RegExp(`klausur|pr(?:ü|ue)fung|schulaufgabe|(?:klassen|kurs|lk|gk|${FAECHER})[\\s-]*(?:lk|gk)?[\\s-]*arbeit(?![a-zäöü])|(?<![a-zäöü])arbeit[\\s:-]+(?:in )?(?:${FAECHER})`, 'i')
/** "Test" als eigenes Wort oder am Wortende ("Vokabeltest"), aber nicht "Testspiel", "Protest" oder "Corona-Test". */
const TEST = /(?<!pro|at|kon|corona[\s-]?|schnell)test(?![a-zäöü])/i
/** "Abi" und "Abitur", aber nicht "Kabine" oder "Abiball" */
const ABI = /(?<![a-zäöü])abi(tur)?(?![a-zäöü])(?![\s-]*(ball|feier|party|motto|streich|zeitung|buch|shirt|pulli|kasse|reise|fahrt|treffen|komitee))/i
export const istKlausurTermin = (titel: string) => KLAUSUR.test(titel) || TEST.test(titel) || ABI.test(titel)

/**
 * Gehört ein Kalendertermin (nach seinem Titel) zu diesem Fach?
 * "Mathe-Klausur" -> Mathematik, "Bio Test" -> Biologie (Wörter ab 3 Buchstaben, die den Fachnamen beginnen).
 */
export function passtZuFach(fach: Fach, titel: string): boolean {
  const name = fach.name.toLowerCase()
  const klein = titel.toLowerCase()
  if (klein.includes(name)) return true
  return klein
    .split(/[^a-zäöüß]+/)
    .filter((w) => w.length >= 3)
    .some((w) => name.startsWith(w))
}
