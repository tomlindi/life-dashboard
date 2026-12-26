// Fitness → Verlauf: alle Einheiten als Liste oder im Monatskalender (mit Bewertung und Pausentagen).
import { useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { db, type Workout } from '../../core/db'
import { heute, tagString, tagVon } from '../../core/datum'
import { kurzDatum } from '../../core/format'
import Karte from '../../core/ui/Karte'
import { PlusKnopf } from '../../core/ui/Formular'
import { AUSDAUER, FARBE, GUT, MITTEL, Segment } from './Bausteine'
import type { FitnessDaten } from './daten'
import { WOCHENTAGE } from './programme'
import WorkoutListe from './WorkoutListe'
import { gymTrainingZu } from './workouts'

const PAUSE = '#5e5ce6'

export default function VerlaufTab({ daten, onEintragen }: { daten: FitnessDaten; onEintragen: () => void }) {
  const [ansicht, setAnsicht] = useState<'liste' | 'kalender'>('liste')
  const [wochen, setWochen] = useState(8)
  const wahl = <Segment label="Ansicht" optionen={[['liste', 'Liste'], ['kalender', 'Kalender']] as const} wert={ansicht} onWahl={setAnsicht} />
  const plus = <PlusKnopf farbe={FARBE} onClick={onEintragen} label="Eintragen" />
  return ansicht === 'liste' ? (
    <Karte titel="Einheiten" akzent={FARBE} rechts={plus}>
      {wahl}
      <WorkoutListe workouts={daten.workouts} maxWochen={wochen} onMehr={() => setWochen(wochen + 12)} />
    </Karte>
  ) : (
    <Kalender daten={daten} wahl={wahl} plus={plus} />
  )
}

function Kalender({ daten, wahl, plus }: { daten: FitnessDaten; wahl: ReactNode; plus: ReactNode }) {
  const h = heute()
  const [monat, setMonat] = useState(h.slice(0, 7))
  const [gewaehlt, setGewaehlt] = useState(h)
  const pausen = new Set((useLiveQuery(() => db.pausentage.toArray(), []) ?? []).map((p) => p.datum))

  const [jahr, m] = monat.split('-').map(Number)
  const verschiebe = (n: number) => setMonat(tagString(new Date(jahr, m - 1 + n, 1, 12)).slice(0, 7))
  const leer = (new Date(jahr, m - 1, 1).getDay() + 6) % 7
  const tage = Array.from({ length: new Date(jahr, m, 0).getDate() }, (_, i) => `${monat}-${String(i + 1).padStart(2, '0')}`)
  const amTag = (t: string) => daten.workouts.filter((w) => tagVon(w.start) === t)

  /** Gut gewinnt, sobald eine Einheit an dem Tag gut war. */
  function farbeAm(liste: Workout[], t: string): [string, string] | null {
    const bewertungen = liste.map((w) => gymTrainingZu(w, daten.einheiten)?.bewertung)
    if (bewertungen.includes('gut')) return [GUT, 'gutes Training']
    if (bewertungen.includes('mittel')) return [MITTEL, 'nicht so gutes Training']
    if (liste.some((w) => w.art === 'Gym')) return [FARBE, 'Gym ohne Bewertung']
    if (liste.length) return [AUSDAUER, 'Ausdauer']
    return pausen.has(t) ? [PAUSE, 'Pausentag'] : null
  }

  const liste = amTag(gewaehlt)
  const pfeil = 'tippbar flex h-11 w-11 items-center justify-center rounded-full bg-karte2'
  return (
    <>
      <Karte titel="Einheiten" akzent={FARBE} rechts={plus}>
        {wahl}
        <div className="mb-3 flex items-center justify-between">
          <button className={pfeil} onClick={() => verschiebe(-1)} aria-label="Voriger Monat">
            <ChevronLeft size={20} />
          </button>
          <h2 className="text-[17px] font-semibold">{new Date(jahr, m - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</h2>
          <button className={pfeil} onClick={() => verschiebe(1)} aria-label="Nächster Monat">
            <ChevronRight size={20} />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {WOCHENTAGE.map((t) => (
            <span key={t} className="text-[12px] text-grau">
              {t}
            </span>
          ))}
          {Array.from({ length: leer }, (_, i) => (
            <span key={i} />
          ))}
          {tage.map((t) => {
            const f = farbeAm(amTag(t), t)
            return (
              <button
                key={t}
                onClick={() => setGewaehlt(t)}
                aria-label={`${kurzDatum(t)}${f ? ` ${f[1]}` : ''}`}
                aria-pressed={t === gewaehlt}
                className={`tippbar mx-auto flex aspect-square w-full max-w-12 items-center justify-center rounded-full text-[15px] ${t === h ? 'font-bold' : ''} ${t > h && !f ? 'text-grau' : ''}`}
                style={{ background: f?.[0], color: f ? (f[0] === AUSDAUER || f[0] === PAUSE ? '#fff' : '#000') : undefined, outline: t === gewaehlt ? '2px solid var(--color-text)' : undefined, outlineOffset: 1 }}
              >
                {Number(t.slice(8))}
              </button>
            )
          })}
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-grau">
          {[[GUT, 'Gut'], [MITTEL, 'Nicht so gut'], [FARBE, 'Gym'], [AUSDAUER, 'Ausdauer'], [PAUSE, 'Pausentag']].map(([farbe, text]) => (
            <li key={text} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: farbe }} /> {text}
            </li>
          ))}
        </ul>
      </Karte>
      <Karte titel={kurzDatum(gewaehlt)} akzent={FARBE}>
        {liste.length > 0 ? (
          <WorkoutListe workouts={liste} ohneKopf />
        ) : (
          <button
            onClick={() => (pausen.has(gewaehlt) ? db.pausentage.delete(gewaehlt) : db.pausentage.put({ datum: gewaehlt }))}
            className="tippbar min-h-12 w-full rounded-2xl bg-karte2 text-[15px] font-semibold"
          >
            {pausen.has(gewaehlt) ? 'Pausentag entfernen' : 'Als Pausentag markieren'}
          </button>
        )}
      </Karte>
    </>
  )
}
