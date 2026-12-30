// Einstellungen → „Gym auf der Uhr“: Pläne an die Garmin schicken, Trainings von dort holen. Anleitung: docs/UHR.md
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDienst } from '../../core/dienst'
import Karte from '../../core/ui/Karte'
import { Schalter } from '../../core/ui/Formular'
import { setzeUhrStand, uhrAbgleich, uhrCode, useUhrStand } from '../fitness/gym/uhr'

const BLAU = '#0a84ff'

export default function GymUhr() {
  const v = useDienst()
  const stand = useUhrStand()
  const [code, setCode] = useState('')
  const [laeuft, setLaeuft] = useState(false)
  const [meldung, setMeldung] = useState('')

  useEffect(() => {
    if (v) void uhrCode(v.code).then(setCode)
  }, [v?.code])

  async function gleicheAb() {
    setLaeuft(true)
    setMeldung('')
    try {
      const n = await uhrAbgleich()
      setMeldung(`✅ Pläne liegen für die Uhr bereit.${n ? ` ${n} ${n === 1 ? 'Training' : 'Trainings'} übernommen.` : ''}`)
    } catch (e) {
      setMeldung('⚠️ ' + (e as Error).message)
    }
    setLaeuft(false)
  }

  if (!v)
    return (
      <Karte titel="Gym auf der Uhr" akzent={BLAU}>
        <p className="mb-3 text-[14px] leading-snug text-grau">Deine Pläne auf der Garmin, die Sätze danach im Verlauf. Das läuft über deinen Life-Worker, der ist hier noch nicht verbunden.</p>
        <Link to="/einstellungen/direkt" className="tippbar flex min-h-12 items-center justify-center rounded-2xl text-[15px] font-semibold text-white" style={{ background: BLAU }}>
          Life-Worker verbinden
        </Link>
      </Karte>
    )

  return (
    <>
      <Karte titel="Gym auf der Uhr" akzent={BLAU}>
        <div className="flex min-h-12 items-center gap-3">
          <span className="flex-1 text-[15px]">Mit der Uhr abgleichen</span>
          <Schalter
            an={stand !== null}
            label="Mit der Uhr abgleichen"
            onClick={() => {
              setMeldung('')
              setzeUhrStand(stand ? null : {})
              if (!stand) void gleicheAb()
            }}
          />
        </div>
        <p className="mt-1 text-[13px] leading-snug text-grau">
          Schickt Pläne und Programme mit den Gewichten vom letzten Mal an die Uhr und holt fertige Trainings ab, immer wenn du Life öffnest oder etwas änderst.
        </p>
        {stand && (
          <button onClick={gleicheAb} disabled={laeuft} className="tippbar mt-3 min-h-12 w-full rounded-2xl bg-karte2 text-[15px] font-semibold disabled:opacity-40" style={{ color: BLAU }}>
            {laeuft ? 'Moment …' : 'Jetzt abgleichen'}
          </button>
        )}
        {(meldung || stand?.fehler) && <p role="status" className="mt-3 text-[14px] leading-snug">{meldung || `⚠️ ${stand!.fehler}`}</p>}
        {!meldung && stand?.letzter && <p className="mt-3 text-[13px] text-grau">Letzter Abgleich: {new Date(stand.letzter).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}</p>}
      </Karte>
      {stand && (
        <Karte titel="Für die Uhr-App">
          <p className="mb-3 text-[14px] leading-snug text-grau">Diese zwei Angaben fragt das Skript am PC einmal ab, wenn es die Uhr-App baut.</p>
          <p className="text-[13px] text-grau">Adresse</p>
          <p className="mb-3 break-all text-[16px] font-semibold select-text">{v.url.replace(/^https:\/\//, '')}</p>
          <p className="text-[13px] text-grau">Uhr-Code</p>
          <p className="text-[20px] font-semibold tracking-wide tabular-nums select-text">{code.match(/.{4}/g)?.join('-')}</p>
          <p className="mt-3 text-[13px] leading-snug text-grau">Mit dem Uhr-Code kommt man nur an deine Gym-Daten, nicht an den Kalender.</p>
        </Karte>
      )}
    </>
  )
}
