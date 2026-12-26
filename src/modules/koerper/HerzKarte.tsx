// Karte "Herz" ganz oben auf Körper: Ruhepuls als Ring, daneben die Abweichung vom eigenen 4-Wochen-Schnitt,
// darunter die HRV der letzten Nacht gegen den Normalbereich von Garmin. Der Ring ist voller, je niedriger der Ruhepuls ist.
import { heute } from '../../core/datum'
import { kurzDatum, zahl } from '../../core/format'
import { useHealthTage } from '../../core/healthDaten'
import { ruhepulsLage } from '../../core/koerper'
import Karte from '../../core/ui/Karte'
import Ring from '../../core/ui/Ring'
import Zaehler from '../../core/ui/Zaehler'
import { ROT } from './farben'

const GUT = '#30d158'
const MITTEL = '#ff9f0a'

export default function HerzKarte() {
  const h = heute()
  const werte = useHealthTage(['ruhepuls', 'hrv', 'hrvNormUnten', 'hrvNormOben'], 35)
  if (!werte.ruhepuls) return null // lädt noch
  const lage = ruhepulsLage(werte.ruhepuls, h)
  const hrvTag = [...(werte.hrv?.keys() ?? [])].sort().at(-1)
  const hrv = hrvTag ? werte.hrv!.get(hrvTag)! : undefined
  const neueste = (m?: Map<string, number>) => [...(m ?? [])].filter(([t]) => !hrvTag || t <= hrvTag).sort((a, b) => a[0].localeCompare(b[0])).at(-1)?.[1]
  const [unten, oben] = [neueste(werte.hrvNormUnten), neueste(werte.hrvNormOben)]
  const hrvLage = hrv === undefined || unten === undefined || oben === undefined ? null : hrv < unten ? { text: 'niedrig', farbe: MITTEL } : hrv > oben ? { text: 'hoch', farbe: '#0a84ff' } : { text: 'normal', farbe: GUT }

  if (!lage && hrv === undefined) {
    return (
      <Karte titel="Herz" akzent={ROT}>
        <p className="text-[14px] text-grau">Noch keine Herzwerte. Verbinde deine Uhr unter Mehr → Einstellungen → Garmin.</p>
      </Karte>
    )
  }

  const d = lage?.abweichung ?? null
  return (
    <Karte titel="Herz" akzent={ROT} rechts={lage && lage.tag !== h && <span className="text-[12px] text-grau">{kurzDatum(lage.tag)}</span>}>
      <div className="flex items-center gap-5">
        <Ring fortschritt={lage ? (90 - lage.wert) / 50 : 0} farbe={ROT} groesse={112} dicke={14}>
          <div>
            <p className="text-[26px] font-bold leading-none">{lage ? <Zaehler wert={lage.wert} /> : '–'}</p>
            <p className="mt-0.5 text-[11px] text-grau">Ruhepuls</p>
          </div>
        </Ring>
        <div className="min-w-0 flex-1">
          {d !== null && lage ? (
            <>
              <p className="text-[13px] text-grau">gegenüber sonst</p>
              <p className="text-[24px] font-bold leading-tight" style={{ color: d >= 5 ? '#ff453a' : d >= 3 ? MITTEL : undefined }}>
                {d === 0 ? 'wie immer' : `${Math.abs(d)} ${d < 0 ? 'niedriger' : 'höher'}`}
              </p>
              <p className="text-[13px] text-grau">Schnitt {lage.schnitt} (4 Wochen)</p>
            </>
          ) : (
            <p className="text-[13px] text-grau">Dein Schnitt kommt nach 7 Tagen mit Werten.</p>
          )}
        </div>
      </div>
      {hrv !== undefined && (
        <div className="mt-4 flex items-center justify-between border-t border-linie pt-3 text-[15px]">
          <span>HRV {hrvTag === h ? 'letzte Nacht' : kurzDatum(hrvTag!)}</span>
          <span className="font-semibold">
            {zahl(hrv, 0)} ms{hrvLage && <span style={{ color: hrvLage.farbe }}> · {hrvLage.text}</span>}
          </span>
        </div>
      )}
    </Karte>
  )
}
