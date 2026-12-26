// Fitness → Training: Wochenziel, Pläne starten, letzte Einheit, Geplantes aus dem Kalender, Sportarten.
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Play } from 'lucide-react'
import { db } from '../../core/db'
import { heute, tagPlus, tagVon, uhrzeit, wochenStart } from '../../core/datum'
import { minutenText, relativ, zahl } from '../../core/format'
import { useEinstellung, useWochenziel } from '../../core/einstellungen'
import Karte from '../../core/ui/Karte'
import Ring from '../../core/ui/Ring'
import Zaehler from '../../core/ui/Zaehler'
import { PlusKnopf } from '../../core/ui/Formular'
import { useKalenderFarben } from '../kalender/farben'
import { SPORTARTEN, istWorkoutTermin, sportart } from './arten'
import { planText } from './ausdauer'
import { FARBE, HAUPTKNOPF, PlusMinus, Segment, ZEILENKNOPF } from './Bausteine'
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
      <Karte titel="Diese Woche" akzent={FARBE}>
        <div className="flex items-center gap-5">
          <Ring fortschritt={woche.length / ziel} farbe={FARBE} groesse={112} dicke={14}>
            <div>
              <p className="text-[26px] font-bold leading-none">
                <Zaehler wert={woche.length} />
              </p>
              <p className="mt-0.5 text-[11px] text-grau">von {ziel}</p>
            </div>
          </Ring>
          <div className="min-w-0">
            <p className="text-[13px] text-grau">trainiert</p>
            <p className="text-[28px] font-bold leading-tight">{minutenText(woche.reduce((s, w) => s + w.dauerMin, 0))}</p>
            {km > 0 && <p className="text-[13px] text-grau">{zahl(km)} km</p>}
          </div>
        </div>
      </Karte>

      <Karte titel="Meine Pläne" akzent={FARBE}>
        <Segment label="Trainingsart" optionen={[['gym', 'Gym'], ['ausdauer', 'Ausdauer']] as const} wert={art} onWahl={setArt} />
        {plaene.length === 0 && <p className="text-[14px] text-grau">Noch keine Pläne. Neue legst du oben unter „Pläne“ an.</p>}
        <ul>
          {plaene.map((p, i) => (
            <li key={p.id} className={`flex min-h-16 items-center gap-3 ${i > 0 ? 'border-t border-linie' : ''}`}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[17px]">{p.name}</p>
                <p className="truncate text-[13px] text-grau">{p.info}</p>
              </div>
              <button onClick={p.los} disabled={belegt || p.leer} aria-label={`${p.name} starten`} className={ZEILENKNOPF.klasse} style={ZEILENKNOPF.stil}>
                Starten
              </button>
            </li>
          ))}
        </ul>
      </Karte>

      <button onClick={() => (art === 'gym' ? start.gym() : start.ausdauer(passende[0]?.art ?? 'Laufen'))} disabled={belegt} className={HAUPTKNOPF} style={{ background: FARBE }}>
        <Play size={20} fill="black" /> {art === 'gym' ? 'Freies Training' : 'Stoppuhr starten'}
      </button>

      <Karte titel="Zuletzt" akzent={FARBE} rechts={<PlusKnopf farbe={FARBE} onClick={onEintragen} label="Eintragen" />}>
        <WorkoutListe workouts={passende.slice(0, 1)} ohneKopf />
      </Karte>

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

      <Karte>
        <PlusMinus label="Wochenziel" text={`${ziel}×`} minusAus={ziel <= 1} plusAus={ziel >= 14} onMinus={() => setZiel(ziel - 1)} onPlus={() => setZiel(ziel + 1)} />
      </Karte>
    </>
  )
}
