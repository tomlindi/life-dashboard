// Seite "Einstellungen": eine kurze Liste, jeder Punkt öffnet seine eigene Unterseite (/einstellungen/<id>).
// Neuer Punkt: unten in GRUPPEN eintragen. Direkt auf der Übersicht stehen nur Darstellung und Wasserziel.
import type { ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { BellRing, Camera, CalendarDays, ChevronRight, ClipboardPaste, Dumbbell, HardDrive, House, LayoutGrid, Minus, Palette, PanelBottom, Plus, Watch, type LucideIcon } from 'lucide-react'
import { autoBackupAn } from '../../core/apple'
import { useAusgeblendet, useEinstellung, useWasserziel } from '../../core/einstellungen'
import { useDienst } from '../../core/dienst'
import { STANDARD_TERMINE_TAGE } from '../../core/import'
import { kiAnbieter } from '../../core/ki'
import Karte from '../../core/ui/Karte'
import Seite from '../../core/ui/Seite'
import { WasserzielStepper } from '../ernaehrung/health'
import { useUhrStand } from '../fitness/gym/uhr'
import KalenderFarbenEinstellung from '../kalender/KalenderFarbenEinstellung'
import SyncKnopf from '../kalender/SyncKnopf'
import BereicheAnzeigen from './BereicheAnzeigen'
import Darstellung from './Darstellung'
import DockSeiten from './DockSeiten'
import FotoAnalyse from './FotoAnalyse'
import { GarminEinstellung, useGarminVerbindung } from './Garmin'
import GarminWorker from './GarminWorker'
import GymUhr from './GymUhr'
import HeuteAnpassen from './HeuteAnpassen'
import OhneKurzbefehle from './OhneKurzbefehle'

/** Life Sync: für wie viele Tage der Kurzbefehl Termine holt (muss zum Kurzbefehl passen). */
function TermineZeitraum() {
  const [tage, setTage] = useEinstellung<number>('termineTage', STANDARD_TERMINE_TAGE)
  return (
    <Karte titel="Life Sync: Termine">
      <div className="flex items-center justify-between">
        <span className="text-[15px]">Zeitraum</span>
        <div className="flex items-center gap-3">
          <button onClick={() => setTage(Math.max(1, tage - 1))} className="tippbar flex h-10 w-10 items-center justify-center rounded-full bg-karte2" aria-label="Einen Tag weniger">
            <Minus size={18} />
          </button>
          <span className="w-20 text-center text-[17px] font-semibold">{tage} Tage</span>
          <button onClick={() => setTage(Math.min(366, tage + 1))} className="tippbar flex h-10 w-10 items-center justify-center rounded-full bg-karte2" aria-label="Einen Tag mehr">
            <Plus size={18} />
          </button>
        </div>
      </div>
      <p className="mt-3 text-[13px] leading-snug text-grau">
        Stell hier dieselbe Anzahl Tage ein, die dein Kurzbefehl abfragt (ab heute 00:00). Importierte Termine in diesem Zeitraum, die im Import fehlen, werden gelöscht. Selbst angelegte und vergangene Termine bleiben.
      </p>
    </Karte>
  )
}

/** Abgleich mit Apple Kalender & Erinnerungen (Kurzbefehl "Life Sync"). Auf Heute gibt es zusätzlich das kleine ↻. */
function AppleAbgleich() {
  const [letzter] = useEinstellung<string | null>('letzterAbgleich', null)
  const direkt = useDienst() !== null
  return (
    <Karte titel="Apple-Abgleich">
      <SyncKnopf />
      <p className="mt-2 text-[13px] leading-snug text-grau">
        Letzter Abgleich: {letzter ? new Date(letzter).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : 'noch nie'}. {!direkt && 'Schneller geht es mit dem kleinen ↻ oben auf Heute.'}
        {autoBackupAn() ? ' Dabei wird automatisch ein Backup gesichert.' : ''}
        {direkt && ' Termine laufen direkt über iCloud. Den Kurzbefehl brauchst du nur noch für Erinnerungen, Apple Health und das automatische Backup.'}
      </p>
    </Karte>
  )
}

interface Punkt {
  zu: string // Pfad, oder die ID einer Unterseite
  name: string
  icon: LucideIcon
  farbe: string
  inhalt?: () => ReactNode // fehlt bei eigenen Seiten (Import, Backup)
}

const GRUPPEN: { name: string; punkte: Punkt[] }[] = [
  {
    name: 'Aufbau',
    punkte: [
      { zu: 'heute', name: 'Heute anpassen', icon: House, farbe: '#0a84ff', inhalt: () => <HeuteAnpassen /> },
      { zu: 'leiste', name: 'Leiste unten', icon: PanelBottom, farbe: '#5e5ce6', inhalt: () => <DockSeiten /> },
      { zu: 'bereiche', name: 'Bereiche anzeigen', icon: LayoutGrid, farbe: '#30d158', inhalt: () => <BereicheAnzeigen /> },
      { zu: 'kalenderfarben', name: 'Kalenderfarben', icon: Palette, farbe: '#ff453a', inhalt: () => <KalenderFarbenEinstellung /> },
    ],
  },
  {
    name: 'Verbindungen',
    punkte: [
      { zu: 'garmin', name: 'Garmin', icon: Watch, farbe: '#40c8e0', inhalt: () => (<><GarminEinstellung /><GarminWorker /></>) },
      { zu: 'uhr', name: 'Gym auf der Uhr', icon: Dumbbell, farbe: '#0a84ff', inhalt: () => <GymUhr /> },
      { zu: 'direkt', name: 'Kalender & Timer direkt', icon: BellRing, farbe: '#ff9f0a', inhalt: () => <OhneKurzbefehle /> },
      { zu: 'apple', name: 'Kurzbefehl (Apple)', icon: CalendarDays, farbe: '#ff453a', inhalt: () => (<><AppleAbgleich /><TermineZeitraum /></>) },
      { zu: 'foto', name: 'Foto-Analyse', icon: Camera, farbe: '#a3e635', inhalt: () => <FotoAnalyse /> },
    ],
  },
  {
    name: 'Daten',
    punkte: [
      { zu: '/backup', name: 'Backup & Daten', icon: HardDrive, farbe: '#8e8e93' },
      { zu: '/import', name: 'Daten importieren', icon: ClipboardPaste, farbe: '#0a84ff' },
    ],
  },
]

export default function EinstellungenSeite() {
  const { teil } = useParams()
  const [wasser, setWasser] = useWasserziel()
  const [ausgeblendet] = useAusgeblendet()
  const garmin = useGarminVerbindung()
  const direkt = useDienst()
  const uhr = useUhrStand()

  if (teil) {
    const punkt = GRUPPEN.flatMap((g) => g.punkte).find((p) => p.zu === teil)
    return punkt?.inhalt ? <Seite titel={punkt.name}>{punkt.inhalt()}</Seite> : <Navigate to="/einstellungen" replace />
  }

  /** Kurzer Stand rechts in der Zeile. */
  const stand: Record<string, string> = {
    bereiche: ausgeblendet.length ? `${ausgeblendet.length} aus` : '',
    garmin: garmin ? (garmin.letzterFehler ? 'Fehler' : 'verbunden') : 'aus',
    direkt: direkt ? (direkt.letzterFehler ? 'Fehler' : 'verbunden') : 'aus',
    uhr: uhr ? (uhr.fehler ? 'Fehler' : 'an') : 'aus',
    foto: kiAnbieter() ? 'an' : 'aus',
  }

  return (
    <Seite titel="Einstellungen">
      <Darstellung />
      {GRUPPEN.map((g) => (
        <section key={g.name}>
          <h2 className="mb-2 mt-2 px-1 text-[13px] font-semibold text-grau">{g.name}</h2>
          <div className="overflow-hidden rounded-3xl bg-karte">
            {g.punkte.map((p, i) => (
              <Link key={p.zu} to={p.zu.startsWith('/') ? p.zu : `/einstellungen/${p.zu}`} className={`tippbar flex min-h-14 items-center gap-3 px-4 ${i > 0 ? 'border-t border-linie' : ''}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: p.farbe + '33' }}>
                  <p.icon size={20} color={p.farbe} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[16px]">{p.name}</span>
                {stand[p.zu] && <span className="shrink-0 text-[13px]" style={{ color: stand[p.zu] === 'Fehler' ? '#ff9f0a' : 'var(--color-grau)' }}>{stand[p.zu]}</span>}
                <ChevronRight size={18} className="shrink-0 text-grau" />
              </Link>
            ))}
          </div>
        </section>
      ))}
      <section>
        <h2 className="mb-2 mt-2 px-1 text-[13px] font-semibold text-grau">Ziele</h2>
        <Karte>
          <div className="flex items-center justify-between">
            <span className="text-[16px]">Wasser pro Tag</span>
            <WasserzielStepper ziel={wasser} setZiel={setWasser} />
          </div>
        </Karte>
      </section>
      <p className="pt-2 text-center text-[12px] text-grau">Life Dashboard · Version {__APP_VERSION__}</p>
    </Seite>
  )
}
