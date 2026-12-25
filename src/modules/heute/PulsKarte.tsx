// Kleine Karte auf "Heute": Ruhepuls, verglichen mit deinem Schnitt der letzten Wochen, sonst der Durchschnittspuls.
// Die Werte kommen aus Apple Health (z. B. von der Garmin-Uhr). Ohne Werte erscheint die Karte nicht.
// Antippen öffnet den Bereich Körper. Ausblenden: Einstellungen → Heute anpassen.
import { Link } from 'react-router-dom'
import { ChevronRight, HeartPulse } from 'lucide-react'
import { heute, tagPlus } from '../../core/datum'
import { kurzDatum, mittel, zahl } from '../../core/format'
import { useHealthTage } from '../../core/healthDaten'
import HealthSymbol from '../../core/ui/HealthSymbol'
import { SPANNE } from './karten'

const FARBE = '#ff375f'

export default function PulsKarte() {
  const health = useHealthTage(['ruhepuls', 'puls'], 29)
  // Ruhepuls bevorzugen; liefert die Uhr keinen aktuellen, den Durchschnittspuls zeigen
  const aktuell = (art: 'ruhepuls' | 'puls') => {
    const letzter = [...(health[art] ?? [])].at(-1)
    return letzter && letzter[0] >= tagPlus(heute(), -2) ? letzter : undefined
  }
  const art = aktuell('ruhepuls') ? 'ruhepuls' : 'puls'
  const wert = aktuell(art)
  if (!wert) return null

  // Vergleich nur mit den Tagen davor, und erst ab 7 Tagen (vorher sagt der Schnitt wenig aus)
  const davor = [...(health[art] ?? [])].filter(([tag]) => tag < wert[0]).map(([, w]) => w)
  const schnitt = davor.length >= 7 ? mittel(davor) : null

  return (
    <Link to="/koerper" className={`${SPANNE.halb} tippbar flex items-center gap-3 rounded-3xl bg-karte p-4`}>
      <HeartPulse size={26} color={FARBE} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-[15px] font-semibold">
          {art === 'ruhepuls' ? 'Ruhepuls' : 'Ø Puls'} {zahl(wert[1], 0)} <span className="font-normal text-grau">bpm</span> <HealthSymbol groesse={11} />
        </p>
        <p className="text-[13px] text-grau">
          {wert[0] === heute() ? 'Heute' : kurzDatum(wert[0])}
          {schnitt !== null && ` · dein Schnitt: ${zahl(schnitt, 0)}`}
        </p>
      </div>
      <ChevronRight size={18} className="shrink-0 text-grau" />
    </Link>
  )
}
