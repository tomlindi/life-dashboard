// Drei schmale Kacheln auf der Heute-Seite nebeneinander: Schritte, Wasser und Fokus.
// Oben ein Ring mit Symbol, darunter Titel, Wert und eine graue Zeile. (Schlaf steht schon in „Dein Tag“.)
// Ein Herz zeigt, dass der Wert aus Apple Health kommt. Antippen öffnet den passenden Bereich.
// Die Fokus-Kachel zeigt einen laufenden Timer live (useFokusUhr schließt auch abgelaufene Phasen ab).
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Footprints, Droplets, Timer, type LucideIcon } from 'lucide-react'
import { db } from '../../core/db'
import { heute } from '../../core/datum'
import { minutenText, zahl } from '../../core/format'
import { useSchrittziel, useWasserziel } from '../../core/einstellungen'
import { GLAS_ML, useHealthTage } from '../../core/healthDaten'
import HealthSymbol from '../../core/ui/HealthSymbol'
import Ring from '../../core/ui/Ring'
import Zaehler from '../../core/ui/Zaehler'
import { wasserMl } from '../ernaehrung/health'
import { useFokusUhr } from '../fokus/lauf'
import { PHASEN_NAME, laeuft, restMs, uhrText, vergangenMs } from '../fokus/timer'
import { lesbar } from '../../core/darstellung'
import { SPANNE } from './karten'

interface KachelProps {
  to: string
  titel: string
  farbe: string
  symbol: LucideIcon
  fortschritt: number // 0 bis 1
  health?: boolean
  wert: ReactNode
  zeile: ReactNode
}

function Kachel({ to, titel, farbe, symbol: Symbol, fortschritt, health, wert, zeile }: KachelProps) {
  return (
    <Link to={to} className="tippbar flex min-w-0 flex-col items-center justify-center gap-2 rounded-3xl bg-karte px-2 py-3 text-center">
      <Ring fortschritt={fortschritt} farbe={farbe} groesse={50} dicke={6}>
        <Symbol size={20} color={farbe} aria-hidden />
      </Ring>
      <div className="w-full min-w-0">
        <p className="flex items-center justify-center gap-1 text-[12px] font-semibold" style={{ color: lesbar(farbe) }}>
          <span className="truncate">{titel}</span>
          {health && <HealthSymbol groesse={10} />}
        </p>
        <p className="truncate text-[19px] font-bold leading-tight tabular-nums">{wert}</p>
        <p className="truncate text-[12px] text-grau">{zeile}</p>
      </div>
    </Link>
  )
}

/** Kleine Einheit hinter einem Wert */
const Einheit = ({ children }: { children: ReactNode }) => <span className="ml-0.5 text-[13px] font-medium text-grau">{children}</span>

export default function HealthKacheln() {
  const tag = heute()
  const [schrittziel] = useSchrittziel()
  const [wasserziel] = useWasserziel()
  const health = useHealthTage(['schritte', 'wasser'], 1)
  const schritte = useLiveQuery(() => db.schritte.get(tag), [tag])?.anzahl ?? 0
  const glaeser = useLiveQuery(async () => new Map((await db.wasser.where('datum').equals(tag).toArray()).map((w) => [w.datum, w.glaeser])), [tag]) ?? new Map<string, number>()
  const ml = wasserMl(tag, health.wasser, glaeser)
  const fokusMin = useLiveQuery(async () => (await db.fokus.where('datum').equals(tag).toArray()).reduce((s, f) => s + f.minuten, 0), [tag]) ?? 0
  const { lauf, zeiten, jetzt } = useFokusUhr()

  // Fokus: Ring = heutige Minuten im Verhältnis zu einem vollen Pomodoro-Durchgang
  const fokusZiel = Math.max(1, zeiten.fokus * zeiten.runden)
  let fokusWert: ReactNode = (
    <>
      <Zaehler wert={fokusMin} />
      <Einheit>min</Einheit>
    </>
  )
  let fokusZeile: ReactNode = fokusMin > 0 ? `heute ${minutenText(fokusMin)}` : 'heute'
  if (lauf) {
    const aktiv = laeuft(lauf)
    if (lauf.art === 'stoppuhr') {
      fokusWert = uhrText(vergangenMs(lauf, jetzt))
      fokusZeile = `Stoppuhr${aktiv ? '' : ' · angehalten'}`
    } else {
      fokusWert = uhrText(Math.max(0, restMs(lauf, jetzt)))
      fokusZeile = `${PHASEN_NAME[lauf.phase]}${lauf.bereit ? ' · bereit' : aktiv ? '' : ' · angehalten'}`
    }
  }

  return (
    <div className={`${SPANNE.halb} grid grid-cols-3 gap-3`}>
      <Kachel
        to="/fitness"
        titel="Schritte"
        farbe="#30d158"
        symbol={Footprints}
        fortschritt={schritte / schrittziel}
        health={health.schritte?.has(tag) ?? false}
        wert={<Zaehler wert={schritte} />}
        zeile={`von ${schrittziel.toLocaleString('de-DE')}`}
      />
      <Kachel
        to="/ernaehrung"
        titel="Wasser"
        farbe="#64d2ff"
        symbol={Droplets}
        fortschritt={ml / (wasserziel * GLAS_ML)}
        health={health.wasser?.has(tag) ?? false}
        wert={
          <>
            <Zaehler wert={ml / 1000} stellen={2} />
            <Einheit>l</Einheit>
          </>
        }
        zeile={`von ${zahl((wasserziel * GLAS_ML) / 1000, 2)} l`}
      />
      <Kachel to="/fokus" titel="Fokus" farbe="#ff9f0a" symbol={Timer} fortschritt={fokusMin / fokusZiel} wert={fokusWert} zeile={fokusZeile} />
    </div>
  )
}
