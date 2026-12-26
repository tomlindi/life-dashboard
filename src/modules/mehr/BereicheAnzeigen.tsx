// Einstellungen → "Daten" (Import, Backup) und "Bereiche anzeigen" (Bereiche ein- und ausblenden).
import { Link } from 'react-router-dom'
import { ChevronRight, ClipboardPaste, HardDrive } from 'lucide-react'
import { module } from '..'
import { useAusgeblendet } from '../../core/einstellungen'
import { Schalter } from '../../core/ui/Formular'
import Karte from '../../core/ui/Karte'

export function DatenLinks() {
  return (
    <Karte titel="Daten">
      {[
        { zu: '/import', name: 'Daten importieren', Icon: ClipboardPaste, farbe: '#0a84ff' },
        { zu: '/backup', name: 'Backup & Daten', Icon: HardDrive, farbe: '#8e8e93' },
      ].map(({ zu, name, Icon, farbe }, i) => (
        <Link key={zu} to={zu} className={`tippbar flex min-h-12 items-center gap-3 px-1 ${i > 0 ? 'border-t border-linie' : ''}`}>
          <Icon size={20} color={farbe} />
          <span className="flex-1 text-[16px]">{name}</span>
          <ChevronRight size={18} className="text-grau" />
        </Link>
      ))}
    </Karte>
  )
}

export default function BereicheAnzeigen() {
  const [ausgeblendet, setAusgeblendet] = useAusgeblendet()
  const umschalten = (id: string) => setAusgeblendet(ausgeblendet.includes(id) ? ausgeblendet.filter((x) => x !== id) : [...ausgeblendet, id])
  return (
    <Karte titel="Bereiche anzeigen">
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
