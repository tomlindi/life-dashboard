// Schlaf aus Apple Health oder Garmin: Schlafindex und Schlafphasen der letzten Nacht.
// Die Nächte kommen aus den einzelnen Phasen (core/health.ts -> naechte()).
import { minutenText } from '../../core/format'
import { SCHLAF_PHASEN, indexFarbe, schlafIndex, type Nacht } from '../../core/health'
import Karte from '../../core/ui/Karte'
import Ring from '../../core/ui/Ring'
import Herkunft from './Herkunft'

const FARBE = '#5e5ce6'

export function SchlafIndexKarte({ nacht, alle, ziel, garmin }: { nacht: Nacht; alle: Nacht[]; ziel: number; garmin: boolean }) {
  const index = schlafIndex(nacht, ziel, alle) // "alle": die Nächte davor zählen für die Regelmäßigkeit
  const farbe = indexFarbe(index.wert)
  return (
    <Karte titel="Schlafindex" akzent={FARBE} rechts={<Herkunft garmin={garmin} health={!garmin} />}>
      <div className="flex items-center gap-5">
        <Ring fortschritt={index.wert / 100} farbe={farbe} groesse={96} dicke={12}>
          <p className="text-[26px] font-bold leading-none">{index.wert}</p>
        </Ring>
        <ul className="min-w-0 flex-1 space-y-1">
          {index.teile.map((t) => (
            <li key={t.name} className="flex justify-between text-[14px]">
              <span className="text-grau">{t.name}</span>
              <span>
                {t.punkte}
                <span className="text-grau">/{t.max}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Karte>
  )
}

/** Schlafphasen der letzten Nacht als ein Balken, darunter die Dauer je Phase. */
export function PhasenKarte({ nacht, garmin }: { nacht: Nacht; garmin: boolean }) {
  // Nur Phasen zeigen, die auch vorkommen (ohne Uhr gibt es z. B. nur "Schlafend")
  const phasen = SCHLAF_PHASEN.filter((p) => nacht.minuten[p.key] > 0)
  return (
    <Karte titel="Schlafphasen" akzent={FARBE} rechts={<Herkunft garmin={garmin} health={!garmin} />}>
      <div className="flex h-4 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {phasen.map((p) => (
          <span key={p.key} style={{ flexGrow: nacht.minuten[p.key], background: p.farbe }} />
        ))}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
        {phasen.map((p) => (
          <li key={p.key} className="flex items-center gap-1.5 text-[14px]">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.farbe }} />
            <span className="flex-1 text-grau">{p.name}</span>
            {minutenText(Math.round(nacht.minuten[p.key]))}
          </li>
        ))}
      </ul>
    </Karte>
  )
}
