// Einstellungen → "Bereiche anzeigen": Bereiche ein- und ausblenden.
import { module } from '..'
import { useAusgeblendet } from '../../core/einstellungen'
import { Schalter } from '../../core/ui/Formular'
import Karte from '../../core/ui/Karte'

export default function BereicheAnzeigen() {
  const [ausgeblendet, setAusgeblendet] = useAusgeblendet()
  const umschalten = (id: string) => setAusgeblendet(ausgeblendet.includes(id) ? ausgeblendet.filter((x) => x !== id) : [...ausgeblendet, id])
  return (
    <Karte titel="Bereiche">
      {module.map((m, i) => (
        <div key={m.id} className={`flex min-h-12 items-center gap-3 px-1 ${i > 0 ? 'border-t border-linie' : ''}`}>
          <m.icon size={20} color={m.farbe} />
          <span className="min-w-0 flex-1 truncate text-[16px]">{m.name}</span>
          <Schalter an={!ausgeblendet.includes(m.id)} onClick={() => umschalten(m.id)} label={`${m.name} anzeigen`} />
        </div>
      ))}
      <p className="mt-3 text-[12px] leading-snug text-grau">Ausgeblendete Bereiche verschwinden aus „Mehr“ und aus der Leiste. Deine Daten bleiben erhalten.</p>
    </Karte>
  )
}
