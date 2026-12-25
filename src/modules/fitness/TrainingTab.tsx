// Fitness → Training: Wochenziel, Pläne starten, letzte Einheit, Geplantes aus dem Kalender, Sportarten.
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Minus, Play, Plus } from 'lucide-react'
import { db } from '../../core/db'
import { heute, tagPlus, tagVon, uhrzeit, wochenStart } from '../../core/datum'
import { relativ, zahl } from '../../core/format'
import { useEinstellung, useWochenziel } from '../../core/einstellungen'
import Karte from '../../core/ui/Karte'
import Ring from '../../core/ui/Ring'
import { useKalenderFarben } from '../kalender/farben'
import { SPORTARTEN, istWorkoutTermin, sportart } from './arten'
import { planText } from './ausdauer'
import { AUSDAUER, FARBE, Segment } from './Bausteine'
import { useStart, type FitnessDaten } from './daten'
import WorkoutListe from './WorkoutListe'

/** Diese Sportarten haben immer eine Kachel, die anderen erst, wenn es Einträge gibt. */
const IMMER = ['Laufen', 'Handball']

export default function TrainingTab({ daten, onEintragen }: { daten: FitnessDaten; onEintragen: () => void }) {
  const { workouts, gymPlaene, ausdauerPlaene, laufend, lauf } = daten
  const [art, setArt] = useEinstellung<'gym' | 'ausdauer'>('fitnessArt', 'gym')
  const [ziel, setZiel] = useWochenziel()
  const start = useStart()
  const belegt = !!laufend || !!lauf
  const { sichtbar } = useKalenderFarben()
  const termine = useLiveQuery(() => db.termine.where('start').between(new Date().toISOString(), new Date(`${tagPlus(heute(), 14)}T23:59:59`).toISOString()).toArray(), []) ?? []
  const geplant = termine.filter((t) => sichtbar(t.kalender) && istWorkoutTermin(t.titel)) // ohne ausgeblendete Kalender

  const ws = wochenStart()
  const woche = workouts.filter((w) => tagVon(w.start) >= ws)
  const km = woche.reduce((s, w) => s + (w.distanzKm ?? 0), 0)
  const passende = workouts.filter((w) => (w.art === 'Gym') === (art === 'gym'))

  const plaene =
    art === 'gym'
      ? gymPlaene.filter((p) => !p.ausgeblendet).map((p) => ({ id: p.id, name: p.name, info: `${p.uebungen.length} Übungen · ${p.uebungen.reduce((n, u) => n + u.saetze, 0)} Sätze`, leer: !p.uebungen.length, los: () => start.gym(p) }))
      : ausdauerPlaene.filter((p) => !p.ausgeblendet).map((p) => ({ id: p.id, name: p.name, info: planText(p), leer: !p.abschnitte.length, los: () => start.ausdauer(p.art, p) }))

  const artenMitDaten = [...new Set(workouts.map((w) => w.art))].filter((a) => a !== 'Gym')
  const kacheln = [...IMMER, ...SPORTARTEN.map((s) => s.name).filter((n) => !IMMER.includes(n) && artenMitDaten.includes(n)), ...artenMitDaten.filter((a) => !SPORTARTEN.some((s) => s.name === a))]

  return (
    <>
      <Karte>
        <div className="flex items-center gap-4">
          <Ring fortschritt={woche.length / ziel} farbe={FARBE} groesse={84} dicke={11}>
            <p className="text-[20px] font-bold leading-none">
              {woche.length}
              <span className="text-[14px] font-medium text-grau">/{ziel}</span>
            </p>
          </Ring>
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-semibold">Wochenziel</p>
            <p className="text-[13px] text-grau">
              {woche.reduce((s, w) => s + w.dauerMin, 0)} Min
              {km > 0 && ` · ${zahl(km)} km`}
            </p>
          </div>
          <button onClick={() => setZiel(Math.max(1, ziel - 1))} className="tippbar flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-karte2" aria-label="Ziel verringern">
            <Minus size={18} />
          </button>
          <button onClick={() => setZiel(Math.min(14, ziel + 1))} className="tippbar -ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-karte2" aria-label="Ziel erhöhen">
            <Plus size={18} />
          </button>
        </div>
      </Karte>

      <Segment label="Trainingsart" optionen={[['gym', 'Gym'], ['ausdauer', 'Ausdauer']] as const} wert={art} onWahl={setArt} />

      <Karte titel="Meine Pläne">
        {plaene.length === 0 && <p className="mb-3 text-[14px] text-grau">Noch keine Pläne.</p>}
        <ul>
          {plaene.map((p, i) => (
            <li key={p.id} className={`flex min-h-16 items-center gap-3 ${i > 0 ? 'border-t border-linie' : ''}`}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-semibold">{p.name}</p>
                <p className="truncate text-[13px] text-grau">{p.info}</p>
              </div>
              <button onClick={p.los} disabled={belegt || p.leer} aria-label={`${p.name} starten`} className="tippbar min-h-11 shrink-0 rounded-xl px-4 text-[14px] font-semibold text-black disabled:opacity-30" style={{ background: FARBE }}>
                Starten
              </button>
            </li>
          ))}
        </ul>
        {art === 'gym' ? (
          <button onClick={() => start.gym()} disabled={belegt} className="tippbar mt-2 min-h-12 w-full rounded-2xl bg-karte2 text-[15px] font-semibold disabled:opacity-30">
            Freies Training starten
          </button>
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button onClick={() => start.ausdauer(passende[0]?.art ?? 'Laufen')} disabled={belegt} className="tippbar flex min-h-12 items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold text-white disabled:opacity-30" style={{ background: AUSDAUER }}>
              <Play size={18} /> Stoppuhr
            </button>
            <button onClick={onEintragen} className="tippbar flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-karte2 text-[15px] font-semibold">
              <Plus size={18} /> Eintragen
            </button>
          </div>
        )}
      </Karte>

      {passende[0] && (
        <Karte titel="Zuletzt">
          <WorkoutListe workouts={passende.slice(0, 1)} ohneKopf />
        </Karte>
      )}

      {geplant.length > 0 && (
        <Karte titel="Geplant" akzent="#ff9f0a">
          <ul className="space-y-3">
            {geplant.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3">
                <span className="truncate text-[16px] font-medium">{t.titel}</span>
                <span className="shrink-0 text-[13px] text-grau">
                  {new Date(t.start).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })}, {uhrzeit(t.start)}
                </span>
              </li>
            ))}
          </ul>
        </Karte>
      )}

      {art === 'ausdauer' && (
        <div className="grid grid-cols-2 gap-3">
          {kacheln.map((name) => {
            const sp = sportart(name)
            const eigene = workouts.filter((w) => w.art === name)
            return (
              <Link key={name} to={`/fitness/sport/${encodeURIComponent(name)}`} className="tippbar flex min-h-[104px] flex-col justify-between rounded-3xl bg-karte p-4">
                <span className="flex items-center justify-between">
                  <sp.icon size={26} color={sp.farbe} />
                  <span className="text-[22px] font-bold" style={{ color: sp.farbe }}>
                    {eigene.filter((w) => tagVon(w.start) >= ws).length}×
                  </span>
                </span>
                <span>
                  <span className="block text-[17px] font-semibold">{name}</span>
                  <span className="block truncate text-[12px] text-grau">{eigene[0] ? `zuletzt ${relativ(tagVon(eigene[0].start))}` : 'noch nichts'}</span>
                </span>
              </Link>
            )
          })}
        </div>
      )}
    </>
  )
}
