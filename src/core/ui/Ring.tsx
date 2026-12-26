// Fortschrittsring wie in Apples Fitness-App.
// Gezeichnet als SVG: ein grauer Kreis als Hintergrund und ein farbiger Kreis,
// von dem wir nur den Teil sichtbar machen, der dem Fortschritt entspricht.
import { useRef, type ReactNode } from 'react'
import { useFuellung } from './fuellen'

interface Props {
  fortschritt: number // 0 bis 1 (mehr als 1 ist erlaubt, der Ring bleibt dann voll)
  farbe: string
  groesse?: number // Durchmesser in Pixeln
  dicke?: number // Strichdicke
  children?: ReactNode // Inhalt in der Mitte (z. B. eine Zahl)
}

export default function Ring({ fortschritt, farbe, groesse = 96, dicke = 12, children }: Props) {
  const radius = (groesse - dicke) / 2
  const umfang = 2 * Math.PI * radius // Länge des Kreises
  const anteil = Math.min(Math.max(fortschritt || 0, 0), 1)
  const bogen = useRef<SVGCircleElement>(null)
  // Füllt sich beim Erscheinen von leer auf voll (core/ui/fuellen.ts)
  useFuellung(anteil, (n) => bogen.current?.setAttribute('stroke-dasharray', `${umfang * n} ${umfang}`))

  return (
    <div className="relative shrink-0" style={{ width: groesse, height: groesse }}>
      {/* -rotate-90: der Ring beginnt oben statt rechts */}
      <svg width={groesse} height={groesse} className="-rotate-90">
        {/* Hintergrundring: gleiche Farbe, aber stark abgedunkelt */}
        <circle
          cx={groesse / 2}
          cy={groesse / 2}
          r={radius}
          fill="none"
          stroke={farbe}
          strokeOpacity={0.2}
          strokeWidth={dicke}
        />
        {/* Fortschritt: stroke-dasharray = "gefüllt, Rest". Runde Enden wie bei Apple. */}
        <circle
          cx={groesse / 2}
          cy={groesse / 2}
          r={radius}
          fill="none"
          stroke={farbe}
          strokeWidth={dicke}
          strokeLinecap="round"
          ref={bogen}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center">{children}</div>
    </div>
  )
}
