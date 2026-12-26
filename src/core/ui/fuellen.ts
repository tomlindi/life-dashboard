// Der gemeinsame Antrieb für "von leer auf voll": Ringe, Balken und Zahlen laufen alle über diese eine Schleife.
// Dadurch sind sie immer genau gleich weit. Am Anfang schnell, zum Ende immer langsamer, nie umgekehrt:
// In jedem Bild wird derselbe Anteil der Reststrecke zurückgelegt. Kommt ein neuer Wert dazwischen, läuft es einfach dorthin weiter.
import { useLayoutEffect, useRef } from 'react'

const TEMPO = 4.5 // pro Sekunde; nach etwa einer Sekunde ist alles voll
const RUHE = 90 // ms: So lange darf kein neues Element dazukommen, dann starten alle zusammen
const HOECHSTENS = 400 // ms: Länger wird auf Nachzügler nicht gewartet
const BILD_MAX = 32 // ms: Ein hängendes Bild beim Laden lässt die Animation warten statt springen

interface Teil {
  ist: number
  ziel: number
  weg: number // Strecke seit dem letzten Zielwechsel, fürs Ende
  zeichne: (wert: number) => void
}

const aktiv = new Set<Teil>()
let laeuft = false
let startAb = 0 // vorher warten alle
let spaetestens = 0
let letztes = 0

function bild(jetzt: number) {
  const dt = Math.min(BILD_MAX, Math.max(0, jetzt - letztes))
  letztes = jetzt
  if (jetzt >= startAb) {
    const anteil = 1 - Math.exp((-TEMPO * dt) / 1000)
    for (const t of aktiv) {
      t.ist += (t.ziel - t.ist) * anteil
      const fertig = Math.abs(t.ziel - t.ist) <= t.weg * 0.004
      if (fertig) t.ist = t.ziel
      t.zeichne(t.ist)
      if (fertig) aktiv.delete(t)
    }
  }
  if (aktiv.size) requestAnimationFrame(bild)
  else laeuft = false
}

function starte(t: Teil, neu: boolean) {
  const jetzt = performance.now()
  if (!laeuft) {
    laeuft = true
    letztes = jetzt
    startAb = jetzt
    spaetestens = jetzt + HOECHSTENS
    requestAnimationFrame(bild)
  }
  // Neue Elemente sammeln, solange noch nichts losgelaufen ist
  if (neu && (aktiv.size === 0 || jetzt < startAb)) startAb = Math.min(jetzt + RUHE, spaetestens)
  aktiv.add(t)
}

/** Ruft `zeichne` in jedem Bild mit dem aktuellen Stand auf, beim Erscheinen von 0 bis `ziel`, später vom alten zum neuen Wert. */
export function useFuellung(ziel: number, zeichne: (wert: number) => void) {
  const teil = useRef<Teil | null>(null)
  // Vor dem ersten Bild, damit nie kurz der volle Wert aufblitzt
  useLayoutEffect(() => {
    const neu = !teil.current
    const t = (teil.current ??= { ist: 0, ziel: 0, weg: 0, zeichne })
    t.zeichne = zeichne
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) t.ist = ziel
    if (t.ziel !== ziel || t.ist !== ziel) {
      if (t.ziel !== ziel) t.weg = Math.abs(ziel - t.ist)
      t.ziel = ziel
      if (t.ist !== ziel) starte(t, neu)
    }
    zeichne(t.ist)
  })
  useLayoutEffect(
    () => () => {
      if (teil.current) aktiv.delete(teil.current)
    },
    [],
  )
}
