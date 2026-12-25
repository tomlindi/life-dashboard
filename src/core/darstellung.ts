// Hell / Dunkel / Automatisch (Einstellungen → Darstellung) und die Akzentfarbe des Scheins hinter dem Inhalt.
// Die Wahl liegt im localStorage dieses Geräts (wie bei Apple pro Gerät), damit die Farbe schon vor dem
// ersten Bild feststeht und nichts aufblitzt. Die Farben selbst stehen in index.css.
import { useEffect, useSyncExternalStore } from 'react'

export type Darstellung = 'hell' | 'dunkel' | 'auto'

const SCHLUESSEL = 'darstellung'
const STANDARD: Darstellung = 'dunkel'
const zuhoerer = new Set<() => void>()
const hellAbfrage = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: light)') : null

export function holeDarstellung(): Darstellung {
  try {
    const wert = localStorage.getItem(SCHLUESSEL)
    return wert === 'hell' || wert === 'dunkel' || wert === 'auto' ? wert : STANDARD
  } catch {
    return STANDARD // privater Modus: localStorage kann fehlen
  }
}

/** Ist gerade wirklich der helle Modus zu sehen? */
const istHell = (d: Darstellung) => d === 'hell' || (d === 'auto' && !!hellAbfrage?.matches)

/** Setzt data-theme am <html> ("hell" oder "dunkel", "Automatisch" ist hier schon aufgelöst) und die Farbe der Statusleiste. */
export function wendeDarstellungAn(d: Darstellung = holeDarstellung()) {
  const hell = istHell(d)
  document.documentElement.dataset.theme = hell ? 'hell' : 'dunkel'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', hell ? '#eef0f6' : '#06070a')
}

export function setzeDarstellung(d: Darstellung) {
  try {
    localStorage.setItem(SCHLUESSEL, d)
  } catch {
    // ohne localStorage gilt die Wahl nur bis zum Neuladen
  }
  wendeDarstellungAn(d)
  zuhoerer.forEach((f) => f())
}

// "Automatisch": Wechselt das iPhone zwischen hell und dunkel, ziehen Farben und Statusleiste mit
hellAbfrage?.addEventListener('change', () => wendeDarstellungAn())

/** Hook: aktuelle Darstellung, aktualisiert sich beim Umschalten. */
export function useDarstellung(): [Darstellung, (d: Darstellung) => void] {
  const wert = useSyncExternalStore(
    (f) => {
      zuhoerer.add(f)
      return () => zuhoerer.delete(f)
    },
    holeDarstellung,
  )
  return [wert, setzeDarstellung]
}

/**
 * Akzentfarbe für Text (Überschriften, Links): auf dunklem Glas etwas heller, im Light Mode etwas dunkler,
 * damit sie gut lesbar bleibt. Stärke und Mischfarbe stehen in index.css (--text-misch, --text-anteil).
 */
export const lesbar = (farbe?: string) => (farbe ? `color-mix(in srgb, ${farbe}, var(--text-misch) var(--text-anteil))` : undefined)

/** Standardfarbe des Scheins (Blau wie "Heute"). */
export const AKZENT_STANDARD = '#0a84ff'

/** Hook für Seiten: färbt den Schein hinter dem Inhalt in der Akzentfarbe der Seite (index.css -> --akzent). */
export function useAkzent(farbe?: string) {
  useEffect(() => {
    document.documentElement.style.setProperty('--akzent', farbe ?? AKZENT_STANDARD)
  }, [farbe])
}
