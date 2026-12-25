// Empfohlene Schlafenszeit für heute: Weckzeit minus Schlafziel (gerechnet in core/schlafenszeit.ts).
// Die Weckzeiten für Schultage und Wochenende stellst du direkt hier ein.
import { heute } from '../../core/datum'
import { useEinstellung } from '../../core/einstellungen'
import { zahl } from '../../core/format'
import type { Nacht } from '../../core/health'
import { istSchultag, minutenAus, schlafenszeit, schnittUhrzeit } from '../../core/schlafenszeit'
import Karte from '../../core/ui/Karte'

const FARBE = '#5e5ce6'

export default function Schlafenszeit({ naechte, ziel }: { naechte: Nacht[]; ziel: number }) {
  const [weckzeiten, setWeckzeiten] = useEinstellung('weckzeiten', { schule: '06:30', frei: '09:00' })
  const { uhr, weckzeit, morgenSchule } = schlafenszeit(heute(), weckzeiten, ziel)

  // Wann wachst du an Schultagen wirklich auf? (die letzten 7 Schultags-Nächte mit Uhrzeit, neueste zuerst)
  const aufwachen = naechte
    .filter((n) => n.aufwachen && istSchultag(n.datum))
    .slice(0, 7)
    .map((n) => n.aufwachen)
  const echt = schnittUhrzeit(aufwachen)
  const eingestellt = minutenAus(weckzeiten.schule)
  const zeigeHinweis = echt !== null && eingestellt !== null && Math.abs(minutenAus(echt)! - eingestellt) > 20

  return (
    <Karte titel="Schlafenszeit" akzent={FARBE}>
      <p className="text-[21px] font-bold leading-tight">Heute spätestens {uhr} ins Bett</p>
      <p className="mt-1 text-[13px] text-grau">
        für {zahl(ziel)} h Schlaf bis {weckzeit} (morgen {morgenSchule ? 'Schultag' : 'frei'})
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {(
          [
            ['schule', 'Schultage'],
            ['frei', 'Wochenende'],
          ] as const
        ).map(([art, name]) => (
          <label key={art} className="block min-w-0 rounded-2xl bg-karte2 px-3 py-2">
            <span className="block text-[11px] text-grau">{name}</span>
            <input
              type="time"
              value={weckzeiten[art]}
              onChange={(e) => setWeckzeiten({ ...weckzeiten, [art]: e.target.value })}
              className="w-full min-w-0 bg-transparent text-[17px] font-semibold text-text outline-none"
              aria-label={`Weckzeit ${name}`}
            />
          </label>
        ))}
      </div>

      {zeigeHinweis && (
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-linie pt-3">
          <p className="min-w-0 text-[13px] leading-snug text-grau">Du wachst an Schultagen im Schnitt um {echt} auf</p>
          <button onClick={() => setWeckzeiten({ ...weckzeiten, schule: echt! })} className="tippbar shrink-0 rounded-full bg-karte2 px-4 py-2 text-[14px] font-semibold">
            Übernehmen
          </button>
        </div>
      )}
    </Karte>
  )
}
