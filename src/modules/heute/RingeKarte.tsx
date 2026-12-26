// Karte "Dein Tag" auf Heute: drei Ringe für Erholung, Schlaf (je 0 bis 100) und Belastung (0 bis 21).
// Eigene Richtwerte: Erholung aus core/erholung.ts, Schlaf aus dem Schlafindex, Belastung aus den Trainings von heute.
// Ohne Schlaf von heute und ohne Training erscheint die Karte nicht. Ausblenden: Einstellungen → Heute anpassen.
import { Link } from 'react-router-dom'
import { BELASTUNG_MAX, tagesBelastung } from '../../core/belastung'
import { indexFarbe } from '../../core/health'
import Karte from '../../core/ui/Karte'
import Ring from '../../core/ui/Ring'
import Zaehler from '../../core/ui/Zaehler'
import { GarminStatus } from '../mehr/Garmin'
import { useErholungHeute } from './erholungDaten'
import { Tipp } from './Morgenbericht'
import { SPANNE } from './karten'

const LEER = '#8e8e93'

export default function RingeKarte() {
  const { erholung, schlaf, trainingHeute, tipp, warnung } = useErholungHeute()
  if (schlaf === null && !trainingHeute) return null
  const last = tagesBelastung(trainingHeute)

  const ringe = [
    { name: 'Erholung', zu: '/koerper', wert: erholung?.wert ?? null, stellen: 0, anteil: (erholung?.wert ?? 0) / 100, farbe: erholung ? indexFarbe(erholung.wert) : LEER },
    { name: 'Schlaf', zu: '/schlaf', wert: schlaf, stellen: 0, anteil: (schlaf ?? 0) / 100, farbe: schlaf === null ? LEER : '#5e5ce6' },
    { name: 'Belastung', zu: '/fitness', wert: last, stellen: 1, anteil: last / BELASTUNG_MAX, farbe: '#0a84ff' },
  ]

  return (
    <Karte titel="Dein Tag" className={SPANNE.halb}>
      <div className="grid grid-cols-3">
        {ringe.map((r) => (
          <Link key={r.name} to={r.zu} className="tippbar flex min-w-0 flex-col items-center gap-2">
            <Ring fortschritt={r.anteil} farbe={r.farbe} groesse={84} dicke={9}>
              <p className="text-[24px] font-bold leading-none">{r.wert === null ? '–' : <Zaehler wert={r.wert} stellen={r.stellen} />}</p>
            </Ring>
            <p className="text-[13px] text-grau">{r.name}</p>
          </Link>
        ))}
      </div>
      {tipp && <Tipp text={tipp} warnung={!!warnung} />}
      <GarminStatus klasse="mt-2 px-1" />
    </Karte>
  )
}
