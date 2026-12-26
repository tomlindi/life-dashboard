// Karte "Nächste Klausur" auf der Startseite (nur in den 14 Tagen davor): wann (Pille mit Countdown), Fach und Thema, Datum mit Uhrzeit und Raum,
// die Lernzeit aus dem Fokus-Timer (letzte 14 Tage) gegen dein Lernziel (Einstellungen → Lernziel pro Klausur),
// dazu der Fachschnitt im aktuellen Halbjahr und die Abi-Prognose. "Jetzt lernen" wählt das Fach im Fokus-Timer und öffnet ihn.
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, holeEinstellung } from '../../core/db'
import { heute, langesDatum } from '../../core/datum'
import { minutenText, relativ, zahl } from '../../core/format'
import { lesbar } from '../../core/darstellung'
import { berechneHalbjahr } from '../schule/noten'
import { abiPrognose, STANDARD_PRUEFUNGEN, type AbiPruefung } from '../schule/abi'
import { LERN_TAGE, useLernziel, useNaechsteKlausur, waehleLernfach } from '../schule/lernzeit'
import { SPANNE } from './karten'

const ORANGE = '#ff9f0a'
const ROT = '#ff453a'

export default function NaechsteKlausur() {
  const naechste = useNaechsteKlausur()
  const [lernziel] = useLernziel()
  const navigate = useNavigate()
  const fachId = naechste?.klausur.fach?.id
  // Schnitt des Fachs im aktuellen Halbjahr und Abi-Prognose (nur wenn die Klausur einem Fach zugeordnet ist)
  const noten = useLiveQuery(async () => {
    if (!fachId) return null
    const [faecher, noten, hj, pruefungen] = await Promise.all([
      db.faecher.toArray(),
      db.noten.toArray(),
      holeEinstellung<number>('aktuellesHalbjahr', 1),
      holeEinstellung<AbiPruefung[]>('abiPruefungen', STANDARD_PRUEFUNGEN),
    ])
    const schnitt = berechneHalbjahr(faecher, noten, hj, hj).ergebnisse.find((e) => e.fach.id === fachId)?.schnitt ?? null
    const abi = abiPrognose(faecher, noten, hj, pruefungen)
    return { schnitt, abi: abi.bestanden ? abi.note : null }
  }, [fachId])
  if (!naechste) return null // keine Klausur geplant (oder lädt noch)

  const { klausur, minuten } = naechste
  const fach = klausur.fach
  const farbe = fach?.farbe ?? ORANGE
  const tage = Math.round((Date.parse(klausur.datum + 'T12:00:00') - Date.parse(heute() + 'T12:00:00')) / 86400000)
  if (tage > LERN_TAGE) return null // noch weit weg: steht unter Schule
  const dringend = tage <= 1
  // "Mathe · Analysis": Fach und Thema. Nennt das Thema das Fach schon ("Mathe-Klausur"), nur das Thema.
  const thema = klausur.titel.trim()
  const titel = fach ? (thema && !thema.toLowerCase().includes(fach.name.toLowerCase().slice(0, 4)) ? `${fach.name} · ${thema}` : fach.name) : thema
  const wann = `${langesDatum(new Date(klausur.datum + 'T12:00:00'))}${klausur.uhrzeit ? `, ${klausur.uhrzeit} Uhr` : ''}${klausur.raum ? ` · ${klausur.raum}` : ''}`
  const anteil = Math.min(1, minuten / (lernziel * 60))

  async function lernen() {
    if (fach) await waehleLernfach(fach.id)
    navigate('/fokus')
  }

  return (
    <section className={`${SPANNE.halb} flex flex-col rounded-3xl bg-karte p-4 md:p-5`}>
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold" style={{ color: lesbar(ORANGE) }}>
          Nächste Klausur
        </h2>
        <span className="shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold" style={{ background: dringend ? ROT : ORANGE, color: dringend ? '#fff' : '#000' }}>
          {relativ(klausur.datum)}
        </span>
      </div>
      <Link to={fach ? `/schule/fach/${fach.id}` : '/schule'} className="tippbar block">
        <p className="truncate text-[22px] font-bold leading-tight">{titel}</p>
        <p className="mt-0.5 text-[14px] text-grau">{wann}</p>
      </Link>

      <div className="mb-1.5 mt-4 flex justify-between text-[13px]">
        <span className="text-grau">Lernzeit ({LERN_TAGE} Tage)</span>
        <span className="font-semibold">
          {minutenText(minuten)} von {lernziel} h
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Lernzeit"
        aria-valuenow={Math.round(anteil * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full"
        style={{ background: `color-mix(in srgb, ${farbe} 20%, transparent)` }}
      >
        <div className="fuell-balken h-full rounded-full transition-all duration-500" style={{ width: `${anteil * 100}%`, background: farbe }} />
      </div>
      <button type="button" onClick={lernen} className="tippbar mt-2 self-end text-[14px] font-semibold" style={{ color: lesbar(farbe) }}>
        Jetzt lernen ›
      </button>

      {fach && (
        <div className="mt-auto flex gap-2 pt-3">
          <span className="flex-1 rounded-2xl bg-text/5 px-3 py-2.5">
            <span className="block text-[12px] text-grau">Schnitt</span>
            <span className="block text-[17px] font-bold">{noten?.schnitt != null ? `${zahl(noten.schnitt)} P` : '–'}</span>
          </span>
          <span className="flex-1 rounded-2xl bg-text/5 px-3 py-2.5">
            <span className="block text-[12px] text-grau">Abi-Prognose</span>
            <span className="block text-[17px] font-bold">{noten?.abi != null ? `≈ ${noten.abi.toFixed(1).replace('.', ',')}` : '–'}</span>
          </span>
        </div>
      )}
    </section>
  )
}
