// Die Seitenleiste am PC (ab 768 px Breite), links neben dem Inhalt. Am Handy gibt es stattdessen die Leiste unten (Dock.tsx).
//   • Oben Logo und Name.
//   • Übersicht, Kalender, Erinnerungen (mit der Zahl der heute fälligen Aufgaben).
//   • "Bereiche": alle Bereiche mit farbigem Punkt (ausgeblendete fehlen, siehe Mehr → Einstellungen → Bereiche anzeigen).
//   • Unten Import, Backup und Einstellungen.
// Die aktuelle Seite bekommt eine Pille in ihrer Akzentfarbe.
import { Link, useLocation } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, ClipboardPaste, HardDrive, House, ListChecks, Settings, type LucideIcon } from 'lucide-react'
import { module } from '../../modules'
import { db } from '../db'
import { heute } from '../datum'
import { useAusgeblendet } from '../einstellungen'
import { lesbar } from '../darstellung'
import { LogoZeile } from './Logo'
import { seiteZu } from './Dock'

interface EintragProps {
  to: string
  name: string
  farbe: string
  aktiv: boolean
  icon?: LucideIcon // ohne Symbol: ein farbiger Punkt (Bereiche)
  zahl?: number // kleine Zahl rechts, z. B. offene Aufgaben
  klein?: boolean
}

function Eintrag({ to, name, farbe, aktiv, icon: Icon, zahl, klein }: EintragProps) {
  return (
    <Link
      to={to}
      aria-current={aktiv ? 'page' : undefined}
      className={`tippbar flex items-center gap-3 rounded-xl px-3 ${klein ? 'min-h-9 text-[14px]' : 'min-h-10 text-[15px]'} ${aktiv ? 'font-semibold' : 'hover:bg-text/6'}`}
      style={{ background: aktiv ? `color-mix(in srgb, ${farbe} 22%, transparent)` : undefined }}
    >
      {Icon ? (
        <Icon size={18} strokeWidth={aktiv ? 2.2 : 2} style={{ color: aktiv ? lesbar(farbe) : 'var(--color-grau)' }} />
      ) : (
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: farbe }} />
      )}
      <span className="min-w-0 flex-1 truncate">{name}</span>
      {zahl ? <span className="text-[13px] text-grau">{zahl}</span> : null}
    </Link>
  )
}

export default function Seitenleiste() {
  const { pathname } = useLocation()
  const aktuell = seiteZu(pathname).id
  const [ausgeblendet] = useAusgeblendet()
  // Heute fällige und überfällige, noch offene Aufgaben
  const faellig = useLiveQuery(() => db.aufgaben.filter((a) => !a.erledigt && !!a.faellig && a.faellig! <= heute()).count(), []) ?? 0

  return (
    <aside className="hidden h-full w-[232px] shrink-0 py-4 pl-4 md:block xl:w-[248px]">
      <div className="flex h-full flex-col gap-5 overflow-y-auto rounded-3xl bg-karte px-3 py-5">
        <Link to="/" className="tippbar px-2">
          <LogoZeile />
        </Link>

        <nav aria-label="Hauptseiten" className="flex flex-col gap-0.5">
          <Eintrag to="/" name="Übersicht" farbe="#0a84ff" icon={House} aktiv={aktuell === 'heute'} />
          <Eintrag to="/kalender" name="Kalender" farbe="#ff453a" icon={CalendarDays} aktiv={aktuell === 'kalender'} />
          <Eintrag to="/erinnerungen" name="Erinnerungen" farbe="#0a84ff" icon={ListChecks} aktiv={aktuell === 'erinnerungen'} zahl={faellig} />
        </nav>

        <nav aria-label="Bereiche" className="flex flex-col gap-0.5">
          <p className="mb-1.5 px-3 text-[12px] font-semibold uppercase tracking-wider text-grau">Bereiche</p>
          {module
            .filter((m) => !ausgeblendet.includes(m.id))
            .map((m) => (
              <Eintrag key={m.id} to={`/${m.id}`} name={m.name} farbe={m.farbe} aktiv={aktuell === m.id} klein />
            ))}
        </nav>

        <nav aria-label="Weiteres" className="mt-auto flex flex-col gap-0.5 border-t border-linie pt-3">
          <Eintrag to="/import" name="Daten importieren" farbe="#0a84ff" icon={ClipboardPaste} aktiv={aktuell === 'import'} klein />
          <Eintrag to="/backup" name="Backup" farbe="#a6a6b0" icon={HardDrive} aktiv={aktuell === 'backup'} klein />
          <Eintrag to="/einstellungen" name="Einstellungen" farbe="#a6a6b0" icon={Settings} aktiv={aktuell === 'einstellungen'} klein />
        </nav>
      </div>
    </aside>
  )
}
