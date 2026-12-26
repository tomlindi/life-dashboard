// Eine Zahl, die beim Erscheinen von 0 auf ihren Wert hochzählt (gleichzeitig mit Ringen und Balken, siehe index.css: fuell-…).
// Ändert sich der Wert später, zählt sie vom alten zum neuen. Mit "Bewegung reduzieren" am iPhone steht sie sofort da.
import { useEffect, useRef, useState } from 'react'
import { zahl } from '../format'

const DAUER = 1000 // ms, wie .fuell-ring in index.css

export default function Zaehler({ wert, stellen = 0, text = (n) => zahl(n, stellen) }: { wert: number; stellen?: number; text?: (n: number) => string }) {
  const [anzeige, setAnzeige] = useState(0)
  const stand = useRef(0) // was gerade zu sehen ist
  useEffect(() => {
    const von = stand.current
    if (von === wert) return
    const setze = (n: number) => {
      stand.current = n
      setAnzeige(n)
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setze(wert)
    let bild = 0
    let start: number | undefined
    const schritt = (jetzt: number) => {
      start ??= jetzt
      const t = Math.min(1, (jetzt - start) / DAUER)
      const faktor = 10 ** stellen
      // Am Anfang schnell, am Ende sanft. Zwischenwerte gerundet, am Schluss genau der echte Wert.
      setze(t === 1 ? wert : Math.round((von + (wert - von) * (1 - (1 - t) ** 3)) * faktor) / faktor)
      if (t < 1) bild = requestAnimationFrame(schritt)
    }
    bild = requestAnimationFrame(schritt)
    return () => cancelAnimationFrame(bild)
  }, [wert, stellen])
  return <span className="tabular-nums">{text(anzeige)}</span>
}
