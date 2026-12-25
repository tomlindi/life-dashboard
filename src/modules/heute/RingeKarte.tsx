// Karte "Dein Tag" auf Heute: drei Ringe für Erholung, Schlaf (je 0 bis 100) und Belastung (0 bis 21).
// Eigene Richtwerte: Erholung aus core/erholung.ts, Schlaf aus dem Schlafindex, Belastung aus den Trainings von heute.
// Ohne Schlaf von heute und ohne Training erscheint die Karte nicht. Ausblenden: Einstellungen → Heute anpassen.
import { Link } from 'react-router-dom'
import { BELASTUNG_MAX, tagesBelastung } from '../../core/belastung'
import { zahl } from '../../core/format'
import { indexFarbe } from '../../core/health'
import Karte from '../../core/ui/Karte'
import Ring from '../../core/ui/Ring'
import { useErholungHeute } from './erholungDaten'
import { SPANNE } from './karten'

const LEER = '#8e8e93'

export default function RingeKarte() {
  const { erholung, schlaf, trainingHeute } = useErholungHeute()
  if (schlaf === null && !trainingHeute) return null
  const last = tagesBelastung(trainingHeute)

  const ringe = [
    { name: 'Erholung', zu: '/koerper', text: erholung ? String(erholung.wert) : '–', anteil: (erholung?.wert ?? 0) / 100, farbe: erholung ? indexFarbe(erholung.wert) : LEER },
    { name: 'Schlaf', zu: '/schlaf', text: schlaf === null ? '–' : zahl(schlaf, 0), anteil: (schlaf ?? 0) / 100, farbe: schlaf === null ? LEER : '#5e5ce6' },
    { name: 'Belastung', zu: '/fitness', text: zahl(last), anteil: last / BELASTUNG_MAX, farbe: '#0a84ff' },
  ]

  return (
    <Karte titel="Dein Tag" className={SPANNE.halb}>
      <div className="grid grid-cols-3">
        {ringe.map((r) => (
          <Link key={r.name} to={r.zu} className="tippbar flex min-w-0 flex-col items-center gap-2">
            <Ring fortschritt={r.anteil} farbe={r.farbe} groesse={84} dicke={9}>
              <p className="text-[24px] font-bold leading-none">{r.text}</p>
            </Ring>
            <p className="text-[13px] text-grau">{r.name}</p>
          </Link>
        ))}
      </div>
      <p className="mt-3 text-[12px] leading-snug text-grau">
        Eigene Richtwerte. Belastung geht bis {BELASTUNG_MAX} und zählt nur Trainings. Für dein Knie zählt, was dein Physio sagt.
      </p>
    </Karte>
  )
}
