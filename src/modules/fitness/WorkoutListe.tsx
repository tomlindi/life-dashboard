// Liste von Workouts, nach Wochen gruppiert. Antippen = bearbeiten (Gym: Training mit Sätzen öffnen).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { db, type Workout } from '../../core/db'
import { tagPlus, tagVon, wochenStart, wocheVon } from '../../core/datum'
import { kurzDatum, zahl } from '../../core/format'
import { pace, sportart } from './arten'
import { dauerGenau, gymTrainingZu } from './workouts'
import { volumen } from './gym/daten'
import WorkoutFormular from './WorkoutFormular'

const QUELLE: Record<string, string> = { health: 'Health', manuell: '', strava: 'Strava' }

export const wochenTitel = (woche: string) =>
  woche === wochenStart() ? 'Diese Woche' : woche === tagPlus(wochenStart(), -7) ? 'Letzte Woche' : `Woche ab ${kurzDatum(woche)}`

/** Farben der Pulszonen 1 bis 5 (locker bis maximal). */
const ZONEN_FARBEN = ['#8e8e93', '#0a84ff', '#30d158', '#ff9f0a', '#ff453a']

/** Puls, Trainingseffekt und Zonenbalken einer Einheit (nur mit Garmin-Daten). */
function GarminZeile({ w }: { w: Workout }) {
  const puls = [w.pulsSchnitt ? `${w.pulsSchnitt} Ø` : '', w.pulsMax ? `${w.pulsMax} max` : ''].filter(Boolean).join(' · ')
  const werte = [puls ? `♥\uFE0E ${puls}` : '', w.trainingseffekt !== undefined ? `TE ${zahl(w.trainingseffekt)}` : ''].filter(Boolean)
  const summe = w.zonenMin?.reduce((s, m) => s + m, 0) ?? 0
  return (
    <>
      {werte.length > 0 && <p className="truncate text-[12px] text-grau">{werte.join('  ·  ')}</p>}
      {summe > 0 && (
        <span className="mb-0.5 mt-1 flex h-1.5 gap-px overflow-hidden rounded-full" role="img" aria-label={`Pulszonen 1 bis 5 in Minuten: ${w.zonenMin!.map((m) => Math.round(m)).join(', ')}`}>
          {w.zonenMin!.map((m, i) => (m > 0 ? <span key={i} style={{ flexGrow: m, flexBasis: 0, background: ZONEN_FARBEN[i] }} /> : null))}
        </span>
      )}
    </>
  )
}

export default function WorkoutListe({ workouts, maxWochen = 8, ohneKopf, onMehr }: { workouts: Workout[]; maxWochen?: number; ohneKopf?: boolean; onMehr?: () => void }) {
  const einheiten = useLiveQuery(() => db.gymEinheiten.toArray(), []) ?? []
  const uebungen = useLiveQuery(() => db.uebungen.toArray(), []) ?? []
  const [bearbeiten, setBearbeiten] = useState<Workout | undefined>()

  const uebungName = (id: string) => uebungen.find((u) => u.id === id)?.name ?? 'Übung'
  const alleWochen = Object.entries(
    workouts.reduce<Record<string, Workout[]>>((acc, w) => {
      ;(acc[wocheVon(tagVon(w.start))] ??= []).push(w)
      return acc
    }, {}),
  ).sort((a, b) => b[0].localeCompare(a[0]))
  const wochen = alleWochen.slice(0, maxWochen)

  if (workouts.length === 0) return <p className="text-[14px] text-grau">Noch keine Workouts.</p>

  return (
    <>
      {wochen.map(([woche, liste]) => {
        const km = liste.reduce((s, w) => s + (w.distanzKm ?? 0), 0)
        return (
          <div key={woche} className="mb-3 last:mb-0">
            {!ohneKopf && <p className="mb-1 flex justify-between text-[12px] font-semibold uppercase tracking-wide text-grau">
              <span>{wochenTitel(woche)}</span>
              <span>
                {liste.length}× · {liste.reduce((s, w) => s + w.dauerMin, 0)} Min{km > 0 ? ` · ${zahl(km)} km` : ''}
              </span>
            </p>}
            <ul>
              {liste
                .sort((a, b) => b.start.localeCompare(a.start))
                .map((w, i) => {
                  const sp = sportart(w.art)
                  const gym = gymTrainingZu(w, einheiten)
                  const p = sp.distanz ? pace(dauerGenau(w), w.distanzKm) : null
                  const details = [
                    new Date(w.start).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }),
                    `${w.dauerMin} Min`,
                    w.distanzKm ? `${zahl(w.distanzKm, 2)} km` : '',
                    p ?? '',
                    w.tore !== undefined ? `${w.tore} ${w.tore === 1 ? 'Tor' : 'Tore'}` : '',
                    gym ? `${zahl(volumen(gym) / 1000)} t` : '',
                    QUELLE[w.quelle] ?? '',
                  ].filter(Boolean)
                  const inhalt = (
                    <>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: sp.farbe + '33' }}>
                        <sp.icon size={20} color={sp.farbe} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[16px] font-medium">
                          {gym ? gym.name : (w.name ?? w.art)}
                          {gym?.bewertung && <span role="img" aria-label={gym.bewertung === 'gut' ? 'Gut' : 'Nicht so gut'} className="ml-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: gym.bewertung === 'gut' ? '#30d158' : '#ff9f0a' }} />}
                          {w.typ && <span className="text-[14px] font-normal" style={{ color: sp.farbe }}> · {w.typ}</span>}
                        </p>
                        <p className="truncate text-[13px] text-grau">{details.join(' · ')}</p>
                        <GarminZeile w={w} />
                        {gym && <p className="truncate text-[12px] text-grau">{gym.uebungen.map((u) => uebungName(u.uebungId)).join(', ')}</p>}
                        {!gym && w.notiz && <p className="truncate text-[12px] text-grau">{w.notiz}</p>}
                      </div>
                      <ChevronRight size={16} className="text-grau" />
                    </>
                  )
                  const klasse = `tippbar flex min-h-16 w-full items-center gap-3 py-1 text-left ${i > 0 ? 'border-t border-linie' : ''}`
                  return (
                    <li key={w.id}>
                      {gym ? (
                        <Link to={`/fitness/gym/training/${gym.id}`} className={klasse}>
                          {inhalt}
                        </Link>
                      ) : (
                        <button onClick={() => setBearbeiten(w)} className={klasse}>
                          {inhalt}
                        </button>
                      )}
                    </li>
                  )
                })}
            </ul>
          </div>
        )
      })}
      {onMehr && alleWochen.length > maxWochen && (
        <button onClick={onMehr} className="tippbar min-h-11 w-full rounded-xl bg-karte2 text-[14px] font-semibold">
          Ältere anzeigen
        </button>
      )}
      <WorkoutFormular offen={!!bearbeiten} onZu={() => setBearbeiten(undefined)} vorhanden={bearbeiten} />
    </>
  )
}
