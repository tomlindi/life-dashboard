// Ein "Hook" (React-Baustein) zum Lesen und Ändern einer Einstellung.
// Benutzung:  const [ziel, setZiel] = useEinstellung('wochenzielWorkouts', 4)
// Der Wert wird in der Datenbank gespeichert und aktualisiert sich überall automatisch.
import { useLiveQuery } from 'dexie-react-hooks'
import { db, setzeEinstellung } from './db'

export function useEinstellung<T>(key: string, standard: T): [T, (neu: T) => void] {
  const eintrag = useLiveQuery(() => db.einstellungen.get(key), [key])
  const wert = eintrag ? (eintrag.value as T) : standard
  return [wert, (neu: T) => void setzeEinstellung(key, neu)]
}

/** IDs der Bereiche, die du in der App ausgeblendet hast (Mehr → Einstellungen → Bereiche anzeigen). */
export const useAusgeblendet = () => useEinstellung<string[]>('ausgeblendeteBereiche', [])

/** Tägliches Schrittziel, gemeinsam genutzt von Heute und Fitness. */
export const useSchrittziel = () => useEinstellung<number>('schrittziel', 10000)

/** Wochenziel Fitness (Anzahl Workouts pro Woche), gemeinsam genutzt von Heute und Fitness. */
export const useWochenziel = () => useEinstellung<number>('wochenzielWorkouts', 4)

/** Tagesziel Wasser in Gläsern (à 250 ml), gemeinsam genutzt von Heute, Ernährung und Einstellungen. */
export const useWasserziel = () => useEinstellung<number>('wasserZielGlaeser', 8)
export const WASSERZIEL_MIN = 1
export const WASSERZIEL_MAX = 20
