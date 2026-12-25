// Empfohlene Schlafenszeit für heute: Weckzeit minus Schlafziel (gerechnet in core/schlafenszeit.ts).
// Die Weckzeiten für Schultage und freie Tage stellst du direkt hier ein.
import { useState } from 'react'
import { X } from 'lucide-react'
import { heute } from '../../core/datum'
import { useEinstellung } from '../../core/einstellungen'
import { kurzDatum, zahl } from '../../core/format'
import type { Nacht } from '../../core/health'
import { istSchultag, minutenAus, schlafenszeit, schnittUhrzeit, type FreieZeit } from '../../core/schlafenszeit'
import Aufklapper from '../../core/ui/Aufklapper'
import Karte from '../../core/ui/Karte'

const FARBE = '#5e5ce6'

/** Eigene freie Tage (bewegliche Ferientage, Fasnacht …). Ferien und Feiertage in BW kennt die App schon. */
function FreieTage({ zeiten, setZeiten }: { zeiten: FreieZeit[]; setZeiten: (z: FreieZeit[]) => void }) {
  const [von, setVon] = useState('')
  const [bis, setBis] = useState('')
  const ende = bis || von
  const gueltig = von !== '' && ende >= von
  const kommende = zeiten.filter((z) => z.bis >= heute()).sort((a, b) => a.von.localeCompare(b.von))
  const feld = 'h-11 w-full min-w-0 rounded-xl bg-karte2 px-2 text-[15px] outline-none'
  return (
    <Aufklapper titel="Eigene freie Tage" anzahl={kommende.length} klein>
      <p className="mb-2 text-[13px] leading-snug text-grau">Ferien und Feiertage in Baden-Württemberg sind schon drin. Hier kommen die beweglichen Ferientage deiner Schule dazu, z. B. Fasnacht.</p>
      {kommende.map((z) => (
        <div key={z.von + z.bis} className="flex items-center text-[15px]">
          <span className="flex-1">{z.von === z.bis ? kurzDatum(z.von) : `${kurzDatum(z.von)} bis ${kurzDatum(z.bis)}`}</span>
          <button onClick={() => setZeiten(zeiten.filter((x) => x !== z))} className="tippbar flex h-11 w-11 items-center justify-center text-grau" aria-label="Freie Zeit entfernen">
            <X size={18} />
          </button>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-2">
        <label className="min-w-0 text-[12px] text-grau">
          Von
          <input type="date" value={von} onChange={(e) => setVon(e.target.value)} className={`${feld} text-text`} />
        </label>
        <label className="min-w-0 text-[12px] text-grau">
          Bis
          <input type="date" value={bis} min={von} onChange={(e) => setBis(e.target.value)} className={`${feld} text-text`} />
        </label>
      </div>
      <button
        disabled={!gueltig}
        onClick={() => {
          setZeiten([...zeiten.filter((z) => z.von !== von || z.bis !== ende), { von, bis: ende }])
          setVon('')
          setBis('')
        }}
        className="tippbar mt-2 min-h-11 w-full rounded-xl bg-karte2 text-[15px] font-semibold disabled:opacity-40"
      >
        Hinzufügen
      </button>
    </Aufklapper>
  )
}

export default function Schlafenszeit({ naechte, ziel }: { naechte: Nacht[]; ziel: number }) {
  const [weckzeiten, setWeckzeiten] = useEinstellung('weckzeiten', { schule: '06:30', frei: '09:00' })
  const [freieZeiten, setFreieZeiten] = useEinstellung<FreieZeit[]>('freieZeiten', [])
  const { uhr, weckzeit, morgenSchule } = schlafenszeit(heute(), weckzeiten, ziel, freieZeiten)

  // Wann wachst du an Schultagen wirklich auf? (die letzten 7 Schultags-Nächte mit Uhrzeit, neueste zuerst)
  const aufwachen = naechte
    .filter((n) => n.aufwachen && istSchultag(n.datum, freieZeiten))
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
            ['frei', 'Freie Tage'],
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

      <div className="mt-2">
        <FreieTage zeiten={freieZeiten} setZeiten={setFreieZeiten} />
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
