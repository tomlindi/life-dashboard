// Zeitraum-Umschalter (1M · 3M · 6M · 1J · Alle) für Verlaufs-Diagramme, z. B. Gewicht, Schlaf, Gewohnheiten.
// Benutzung:
//   const [zeitraum, setZeitraum] = useState<ZeitraumLabel>('3M')
//   <ZeitraumWahl wert={zeitraum} onWahl={setZeitraum} />
//   const ab = zeitraumAb(zeitraum)   // "JJJJ-MM-TT" oder '' für "Alle"
import { heute, tagPlus } from '../datum'

export const ZEITRAEUME = [
  { label: '1M', tage: 30 },
  { label: '3M', tage: 91 },
  { label: '6M', tage: 182 },
  { label: '1J', tage: 365 },
  { label: 'Alle', tage: Infinity },
] as const

export type ZeitraumLabel = (typeof ZEITRAEUME)[number]['label']

/** Erster Tag des Zeitraums als "JJJJ-MM-TT", bei "Alle" ein leerer Text (alles ist >= ''). */
export function zeitraumAb(label: ZeitraumLabel): string {
  const tage = ZEITRAEUME.find((z) => z.label === label)!.tage
  return tage === Infinity ? '' : tagPlus(heute(), -tage)
}

/** Die helle Fläche im Umschalter, gleitet zur gewählten Stelle. Der Umschalter braucht "relative", gap-1 und p-1. */
export function Gleiter({ anzahl, stelle }: { anzahl: number; stelle: number }) {
  if (stelle < 0) return null
  return (
    <span className="pointer-events-none absolute inset-1" aria-hidden>
      <span
        className="gleiter block h-full rounded-lg"
        style={{ width: `calc((100% - ${(anzahl - 1) * 4}px) / ${anzahl})`, transform: `translateX(calc(${stelle} * (100% + 4px)))`, background: 'var(--color-segment)', boxShadow: '0 1px 4px rgb(0 0 0 / 0.12)' }}
      />
    </span>
  )
}

export function ZeitraumWahl({ wert, onWahl }: { wert: ZeitraumLabel; onWahl: (z: ZeitraumLabel) => void }) {
  return (
    <div className="relative mb-3 flex gap-1 rounded-xl bg-karte2 p-1">
      <Gleiter anzahl={ZEITRAEUME.length} stelle={ZEITRAEUME.findIndex((z) => z.label === wert)} />
      {ZEITRAEUME.map((z) => (
        <button
          key={z.label}
          onClick={() => onWahl(z.label)}
          className="tippbar relative min-h-8 flex-1 rounded-lg text-[13px] font-semibold"
        >
          {z.label}
        </button>
      ))}
    </div>
  )
}
