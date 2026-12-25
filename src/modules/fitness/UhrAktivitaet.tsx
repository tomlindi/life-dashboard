// Karte "Aktivität von der Uhr": Werte, die z. B. die Garmin-Uhr über Apple Health schickt
// (aktive Energie, Ruheenergie, Distanz, Stockwerke, Achtsamkeit). Heute und Ø der letzten 7 Tage.
// Ohne solche Werte in den letzten 14 Tagen erscheint die Karte nicht.
import { heute, tagPlus } from '../../core/datum'
import { mittel, zahl } from '../../core/format'
import { ART_EINHEIT, ART_NAMEN, type HealthArt } from '../../core/health'
import { useHealthTage } from '../../core/healthDaten'
import Karte from '../../core/ui/Karte'
import HealthSymbol from '../../core/ui/HealthSymbol'

const ARTEN: HealthArt[] = ['aktivEnergie', 'ruheEnergie', 'distanz', 'stockwerke', 'achtsamkeit']
const FARBEN: Partial<Record<HealthArt, string>> = { aktivEnergie: '#ff375f', ruheEnergie: '#ff9f0a', distanz: '#30d158', stockwerke: '#64d2ff', achtsamkeit: '#5ac8fa' }

export default function UhrAktivitaet() {
  const health = useHealthTage(ARTEN, 14)
  const h = heute()
  const tage7 = Array.from({ length: 7 }, (_, i) => tagPlus(h, -i))
  const zeilen = ARTEN.map((art) => {
    const werte = health[art]
    if (!werte?.size) return null
    // Ø nur über Tage mit Messung, heute zählt nicht mit (der Tag läuft noch)
    const schnitt = mittel(tage7.slice(1).map((t) => werte.get(t)).filter((w): w is number => w !== undefined))
    return { art, heute: werte.get(h), schnitt }
  }).filter((z) => z !== null)
  if (!zeilen.length) return null

  const format = (art: HealthArt, w?: number | null) => (w === undefined || w === null ? '–' : zahl(w, art === 'distanz' ? 1 : 0))
  return (
    <Karte titel="Aktivität von der Uhr" akzent="#ff375f" rechts={<HealthSymbol />}>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        {zeilen.map(({ art, heute: wertHeute, schnitt }) => (
          <div key={art} className="min-w-0">
            <p className="truncate text-[13px] text-grau">{ART_NAMEN[art]}</p>
            <p className="text-[22px] font-bold leading-tight" style={{ color: FARBEN[art] }}>
              {format(art, wertHeute)}
              <span className="ml-1 text-[13px] font-medium text-grau">{ART_EINHEIT[art]}</span>
            </p>
            <p className="text-[12px] text-grau">Ø 7 Tage: {format(art, schnitt)}</p>
          </div>
        ))}
      </div>
    </Karte>
  )
}
