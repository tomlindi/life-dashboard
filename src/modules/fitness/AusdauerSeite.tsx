// Laufende Ausdauer-Einheit: Stoppuhr, bei einem Plan mit Abschnitten und Intervallen.
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Pause, Play, SkipForward } from 'lucide-react'
import { db, setzeEinstellung } from '../../core/db'
import { useAkzent } from '../../core/darstellung'
import { zahl } from '../../core/format'
import { erlaubeTon, piep, vibriere } from '../../core/ton'
import Karte from '../../core/ui/Karte'
import Sheet from '../../core/ui/Sheet'
import { Balken, Chips, Eingabe } from '../../core/ui/Formular'
import { SPORTARTEN, pace, sportart } from './arten'
import { LAUF_KEY, geschaffteMeter, laufMs, mengeText, naechste, pausiere, schalteWeiter, speichereLauf, uhrText, weiter, type AusdauerLauf } from './ausdauer'
import { AUSDAUER, Kennzahlen, MITTEL, PlusMinus, useJetzt } from './Bausteine'
import { merkeTab } from './tabStand'

const speichere = (l: AusdauerLauf) => setzeEinstellung(LAUF_KEY, l)

export default function AusdauerSeite() {
  const lauf = useLiveQuery(async () => ((await db.einstellungen.get(LAUF_KEY))?.value as AusdauerLauf | undefined) ?? null, [])
  if (lauf === undefined) return null
  return lauf ? <Laufend lauf={lauf} /> : <Navigate to="/fitness" replace />
}

function Laufend({ lauf }: { lauf: AusdauerLauf }) {
  const navigate = useNavigate()
  const jetzt = useJetzt()
  const [beenden, setBeenden] = useState<{ weiterlaufen: boolean } | null>(null)
  const [km, setKm] = useState('')
  const [anstrengung, setAnstrengung] = useState(6)
  useAkzent(AUSDAUER)

  // Abgelaufene Zeit-Abschnitte weiterschalten, mit Ton
  useEffect(() => {
    if (lauf.pausiertSeit) return
    const neu = schalteWeiter(lauf, jetzt)
    if (neu === lauf) return
    void speichere(neu)
    piep()
    vibriere()
  }, [lauf, jetzt])

  const ms = laufMs(lauf, jetzt)
  const phase = lauf.phasen?.[lauf.phase]
  const danach = lauf.phasen?.[lauf.phase + 1]
  const inPhase = Math.max(0, ms - lauf.phaseStartMs) / 1000
  const zeit = phase?.menge.einheit === 'zeit'
  const strecke = parseFloat(km.replace(',', '.'))
  const kmWert = Number.isFinite(strecke) && strecke > 0 ? strecke : undefined
  const mitDistanz = sportart(lauf.art).distanz

  function oeffneEnde() {
    const m = geschaffteMeter(lauf)
    setKm(m ? zahl(m / 1000, 2) : '')
    setBeenden({ weiterlaufen: !lauf.pausiertSeit })
    void speichere(pausiere(lauf))
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 pb-8 pt-2">
      <header className="sticky top-2 z-20 flex items-center gap-3 rounded-3xl p-4" style={{ background: 'var(--color-hinweis)' }}>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[19px] font-bold">{lauf.name ?? lauf.art}</h1>
          <p className="text-[13px] text-grau">{lauf.pausiertSeit ? 'Pausiert' : 'Läuft'}</p>
        </div>
        <button onClick={oeffneEnde} className="tippbar min-h-11 rounded-xl px-4 text-[15px] font-semibold text-white" style={{ background: AUSDAUER }}>
          Beenden
        </button>
      </header>

      {!lauf.phasen && (
        <Karte>
          <Chips optionen={SPORTARTEN.map((s) => s.name).filter((n) => n !== 'Gym')} wert={lauf.art} onWahl={(art) => void speichere({ ...lauf, art })} farbe={sportart(lauf.art).farbe} />
        </Karte>
      )}

      {lauf.phasen && (
        <Karte className="text-center">
          {phase ? (
            <>
              <p className="text-[13px] text-grau">
                Abschnitt {lauf.phase + 1} von {lauf.phasen.length}
              </p>
              <h2 className="text-[20px] font-semibold">
                {phase.name}
                {phase.von && ` ${phase.nr} von ${phase.von}`}
              </h2>
              <p className="my-2 text-[60px] font-bold leading-none tabular-nums" style={{ color: phase.pause ? MITTEL : undefined }}>
                {zeit ? uhrText(Math.ceil(phase.menge.wert - inPhase)) : mengeText(phase.menge)}
              </p>
              {zeit && <Balken wert={inPhase / phase.menge.wert} farbe={phase.pause ? MITTEL : AUSDAUER} />}
              <button
                onClick={() => {
                  erlaubeTon()
                  void speichere(naechste(lauf))
                }}
                className={`tippbar mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold ${zeit ? 'bg-karte2' : 'text-white'}`}
                style={{ background: zeit ? undefined : AUSDAUER }}
              >
                <SkipForward size={18} /> {zeit ? 'Überspringen' : 'Geschafft, weiter'}
              </button>
              <p className="mt-3 text-[14px] text-grau">Danach: {danach ? `${danach.name} ${mengeText(danach.menge)}` : 'geschafft'}</p>
            </>
          ) : (
            <h2 className="text-[20px] font-semibold">Plan geschafft</h2>
          )}
        </Karte>
      )}

      <Karte className="text-center">
        <p role="timer" className={`font-bold leading-tight tabular-nums ${lauf.phasen ? 'text-[36px]' : 'py-4 text-[64px]'}`}>
          {uhrText(Math.floor(ms / 1000))}
        </p>
        <button
          onClick={() => {
            erlaubeTon()
            void speichere(lauf.pausiertSeit ? weiter(lauf) : pausiere(lauf))
          }}
          className={`tippbar mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold ${lauf.pausiertSeit ? 'text-white' : 'bg-karte2'}`}
          style={{ background: lauf.pausiertSeit ? AUSDAUER : undefined }}
        >
          {lauf.pausiertSeit ? <Play size={18} /> : <Pause size={18} />} {lauf.pausiertSeit ? 'Weiter' : 'Pause'}
        </button>
      </Karte>

      <Sheet
        titel="Einheit speichern"
        offen={!!beenden}
        onZu={() => {
          if (beenden?.weiterlaufen) void speichere(weiter(lauf))
          setBeenden(null)
        }}
      >
        <div className="flex flex-col gap-4">
          <Kennzahlen
            werte={[
              { wert: uhrText(ms / 1000), label: 'Dauer' },
              { wert: lauf.art, label: 'Sportart' },
              ...(kmWert && lauf.art !== 'Rad' ? [{ wert: pace(ms / 60000, kmWert)?.replace(' /km', '') ?? '–', label: 'min/km' }] : []),
            ]}
          />
          {mitDistanz && <Eingabe label="Distanz (km)" value={km} onChange={(e) => setKm(e.target.value)} inputMode="decimal" placeholder="z. B. 5,5" />}
          <PlusMinus label="Anstrengung" text={`${anstrengung} / 10`} minusAus={anstrengung <= 1} plusAus={anstrengung >= 10} onMinus={() => setAnstrengung(anstrengung - 1)} onPlus={() => setAnstrengung(anstrengung + 1)} />
          <button
            onClick={async () => {
              merkeTab('verlauf')
              await speichereLauf(lauf, { km: mitDistanz ? kmWert : undefined, anstrengung })
              navigate('/fitness', { replace: true })
            }}
            className="tippbar min-h-14 rounded-2xl text-[17px] font-semibold text-white"
            style={{ background: AUSDAUER }}
          >
            Speichern
          </button>
          <button
            onClick={async () => {
              if (!confirm('Einheit verwerfen? Sie wird nicht gespeichert.')) return
              await db.einstellungen.delete(LAUF_KEY)
              navigate('/fitness', { replace: true })
            }}
            className="tippbar min-h-12 rounded-2xl bg-karte2 text-[15px] text-[#ff453a]"
          >
            Verwerfen
          </button>
        </div>
      </Sheet>
    </div>
  )
}
