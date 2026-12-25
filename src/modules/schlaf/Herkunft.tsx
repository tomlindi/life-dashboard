// Kleines Zeichen oben rechts an einer Karte: Woher kommen die Werte (Apple Health oder Garmin)?
import HealthSymbol from '../../core/ui/HealthSymbol'

export default function Herkunft({ health, garmin }: { health?: boolean; garmin?: boolean }) {
  return (
    <span className="flex shrink-0 items-center gap-2">
      {garmin && <span className="text-[12px] text-grau">Garmin</span>}
      {health && <HealthSymbol />}
    </span>
  )
}
