// DIE LISTE ALLER BEREICHE.
// Einen Bereich ausblenden: Zeile hier löschen (oder mit // auskommentieren).
// Einen neuen Bereich hinzufügen: Ordner in src/modules/ anlegen und hier eintragen.
// Die Reihenfolge bestimmt die Reihenfolge der Kacheln auf der Startseite.
import fitness from './fitness'
import knie from './knie'
import schule from './schule'
import ziele from './ziele'
import notizen from './notizen'
import gewohnheiten from './gewohnheiten'
import geld from './geld'
import schlaf from './schlaf'
import ernaehrung from './ernaehrung'
import koerper from './koerper'
import freunde from './freunde'
import hobbys from './hobbys'
import fokus from './fokus'
import stimmung from './stimmung'
import studium from './studium'
import type { Modul } from '../core/module'

export const module: Modul[] = [
  fitness,
  knie,
  schule,
  studium,
  ziele,
  notizen,
  gewohnheiten,
  geld,
  schlaf,
  ernaehrung,
  koerper,
  freunde,
  hobbys,
  fokus,
  stimmung,
]

/**
 * Standard-Seiten im Dock. Wählbar sind "heute", "kalender", "erinnerungen" und alle Bereiche, höchstens 4.
 * Dazu kommt immer "Mehr". Ändern: Mehr → Einstellungen → Dock-Seiten.
 */
export const STANDARD_TABS = ['heute', 'kalender', 'fitness', 'ziele']
export const MAX_TABS = 4

/** Gruppen auf der Seite "Mehr". Was in keiner Gruppe steht, erscheint dort unter "Weitere". */
export const GRUPPEN: { name: string; ids: string[] }[] = [
  { name: 'Gesundheit', ids: ['fitness', 'schlaf', 'koerper', 'ernaehrung', 'knie'] },
  { name: 'Schule & Zukunft', ids: ['schule', 'studium', 'fokus', 'ziele'] },
  { name: 'Alltag', ids: ['kalender', 'erinnerungen', 'notizen', 'gewohnheiten', 'geld'] },
  { name: 'Privat', ids: ['freunde', 'hobbys', 'stimmung'] },
]
