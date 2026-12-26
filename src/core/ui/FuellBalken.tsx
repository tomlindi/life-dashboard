// Der farbige Teil eines Balkens, füllt sich beim Erscheinen (core/ui/fuellen.ts).
// Gehört in einen runden Rahmen mit "overflow-hidden". Er wird hineingeschoben statt breiter gemacht, das läuft auf dem Handy flüssiger.
import { useRef } from 'react'
import { useFuellung } from './fuellen'

export default function FuellBalken({ anteil, farbe }: { anteil: number; farbe: string }) {
  const balken = useRef<HTMLDivElement>(null)
  useFuellung(Math.min(1, Math.max(0, anteil || 0)), (n) => {
    if (balken.current) balken.current.style.transform = `translateX(${(n - 1) * 100}%)`
  })
  return <div ref={balken} data-balken className="h-full rounded-full" style={{ background: farbe }} />
}
