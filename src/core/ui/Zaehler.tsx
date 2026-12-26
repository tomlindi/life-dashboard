// Eine Zahl, die beim Erscheinen von 0 auf ihren Wert hochzählt, im Gleichschritt mit Ringen und Balken (core/ui/fuellen.ts).
// Der Platz für die fertige Zahl ist von Anfang an reserviert, damit beim Zählen nichts wackelt.
import { useRef } from 'react'
import { useFuellung } from './fuellen'

export default function Zaehler({ wert, stellen = 0, text }: { wert: number; stellen?: number; text?: (n: number) => string }) {
  const feld = useRef<HTMLSpanElement>(null)
  const ende = text ? text(wert) : wert.toLocaleString('de-DE', { maximumFractionDigits: stellen })
  // Immer so viele Nachkommastellen wie am Ende, sonst springt die Breite (11 → 11,1)
  const komma = ende.includes(',') ? ende.length - ende.indexOf(',') - 1 : 0
  const format = text ?? ((n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: komma, maximumFractionDigits: komma }))
  useFuellung(wert, (n) => {
    if (feld.current) feld.current.textContent = n === wert ? ende : format(n)
  })
  return (
    <span className="relative inline-block tabular-nums">
      <span className="invisible" aria-hidden>
        {ende}
      </span>
      <span ref={feld} className="absolute inset-0 whitespace-nowrap text-center" />
    </span>
  )
}
