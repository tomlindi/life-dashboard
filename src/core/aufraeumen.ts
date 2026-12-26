// Einmaliger Umbau für 1.18.1: neue, kürzere Startseite und Hobbys, Freunde, Stimmung ausgeblendet.
// Ändert nur zwei Einstellungen, keine Einträge. Danach gilt wieder, was du selbst einstellst.
import { db } from './db'

/** Diese Bereiche sind anfangs ausgeblendet (Mehr → Einstellungen → Bereiche anzeigen). */
const ANFANGS_AUSGEBLENDET = ['hobbys', 'freunde', 'stimmung']
const MERKER = 'aufgeraeumt'

export async function raeumeEinmalAuf() {
  await db.transaction('rw', db.einstellungen, async () => {
    if (await db.einstellungen.get(MERKER)) return
    const bisher = ((await db.einstellungen.get('ausgeblendeteBereiche'))?.value as string[] | undefined) ?? []
    await db.einstellungen.put({ key: 'ausgeblendeteBereiche', value: [...new Set([...bisher, ...ANFANGS_AUSGEBLENDET])] })
    await db.einstellungen.delete('heuteKarten') // eigene Reihenfolge von früher: ab jetzt gilt der neue Standard
    await db.einstellungen.put({ key: MERKER, value: true })
  })
}
