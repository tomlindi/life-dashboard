// Fitness → Pläne → Programme: Pläne auf feste Wochentage verteilt, über mehrere Wochen.
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Pencil } from 'lucide-react'
import { db, type Programm } from '../../core/db'
import { tagPlus, wochenStart } from '../../core/datum'
import { kurzDatum } from '../../core/format'
import Karte from '../../core/ui/Karte'
import Sheet from '../../core/ui/Sheet'
import { Eingabe, Schalter } from '../../core/ui/Formular'
import { FARBE, GUT, PlusMinus, Segment } from './Bausteine'
import { useStart, type FitnessDaten } from './daten'
import { WOCHENTAGE, ausdauerPlanFuerWoche, gymPlanFuerWoche, laeuftProgramm, neuesProgramm, programmText, programmWoche, wochenTage } from './programme'

export default function Programme({ daten }: { daten: FitnessDaten }) {
  const programme = useLiveQuery(() => db.programme.toArray(), []) ?? []
  const [offen, setOffen] = useState<string | null>(null)
  const bearbeitet = programme.find((p) => p.id === offen)
  return (
    <>
      <button
        onClick={async () => {
          const p = neuesProgramm()
          await db.programme.add(p)
          setOffen(p.id)
        }}
        className="tippbar min-h-12 rounded-2xl text-[15px] font-semibold text-black"
        style={{ background: FARBE }}
      >
        + Neues Programm
      </button>
      {programme.map((p) => (
        <ProgrammKarte key={p.id} p={p} daten={daten} onBearbeiten={() => setOffen(p.id)} />
      ))}
      {bearbeitet && <ProgrammEditor p={bearbeitet} daten={daten} onZu={() => setOffen(null)} />}
    </>
  )
}

function ProgrammKarte({ p, daten, onBearbeiten }: { p: Programm; daten: FitnessDaten; onBearbeiten: () => void }) {
  const start = useStart()
  const woche = programmWoche(p)
  const laeuft = laeuftProgramm(p, woche)
  const leichter = p.leichter.includes(woche)
  const belegt = !!daten.laufend || !!daten.lauf

  return (
    <Karte>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[17px] font-semibold">{p.name}</h2>
          <p className="text-[13px] text-grau">{programmText(p)}</p>
        </div>
        <button onClick={onBearbeiten} className="tippbar flex h-11 w-11 items-center justify-center rounded-full bg-karte2" aria-label={`${p.name} bearbeiten`}>
          <Pencil size={18} />
        </button>
      </div>
      {laeuft && (
        <>
          <ul className="mt-2">
            {wochenTage(p, woche, daten.einheiten, daten.workouts).map((t, i) => {
              const gym = daten.gymPlaene.find((x) => x.id === t.planId)
              const ausdauer = daten.ausdauerPlaene.find((x) => x.id === t.planId)
              const bezug = { id: p.id, woche, tag: t.tag }
              const los = () => {
                if (gym) void start.gym(gymPlanFuerWoche(gym, p, woche), bezug)
                else if (ausdauer) void start.ausdauer(ausdauer.art, ausdauerPlanFuerWoche(ausdauer, p, woche), bezug)
              }
              const name = (gym ?? ausdauer)?.name ?? 'Gelöschter Plan'
              return (
                <li key={t.tag} className={`flex min-h-16 items-center gap-3 ${i > 0 ? 'border-t border-linie' : ''}`}>
                  <span className="w-7 text-[15px] font-bold">{WOCHENTAGE[t.tag]}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-medium">{name}</p>
                    <p className="text-[13px] text-grau">{{ erledigt: 'Erledigt', heute: 'Heute', verpasst: 'Verpasst', kommt: kurzDatum(t.datum) }[t.stand]}</p>
                  </div>
                  {t.stand === 'erledigt' && <Check size={20} color={GUT} strokeWidth={3} aria-hidden />}
                  {(t.stand === 'heute' || t.stand === 'verpasst') && (
                    <button
                      onClick={los}
                      disabled={belegt || !(gym ?? ausdauer)}
                      aria-label={`${name} ${t.stand === 'heute' ? 'starten' : 'nachholen'}`}
                      className={`tippbar min-h-11 rounded-xl px-4 text-[14px] font-semibold disabled:opacity-30 ${t.stand === 'heute' ? 'text-black' : 'bg-karte2'}`}
                      style={{ background: t.stand === 'heute' ? FARBE : undefined }}
                    >
                      {t.stand === 'heute' ? 'Starten' : 'Nachholen'}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          <button
            onClick={() => db.programme.update(p.id, { leichter: leichter ? p.leichter.filter((w) => w !== woche) : [...p.leichter, woche] })}
            aria-pressed={leichter}
            className="tippbar mt-2 min-h-11 w-full rounded-xl bg-karte2 text-[14px] font-semibold"
            style={{ color: leichter ? GUT : undefined }}
          >
            {leichter ? 'Diese Woche leichter: an' : 'Diese Woche leichter'}
          </button>
        </>
      )}
    </Karte>
  )
}

function ProgrammEditor({ p, daten, onZu }: { p: Programm; daten: FitnessDaten; onZu: () => void }) {
  const aendere = (neu: Partial<Programm>) => void db.programme.update(p.id, neu)
  const diese = wochenStart()
  const naechste = tagPlus(diese, 7)
  const gruppen = [
    ['Gym', daten.gymPlaene],
    ['Ausdauer', daten.ausdauerPlaene],
  ] as const
  return (
    <Sheet titel="Programm" offen onZu={onZu}>
      <div className="flex flex-col gap-4">
        <Eingabe label="Name" defaultValue={p.name} onBlur={(e) => aendere({ name: e.target.value.trim() || p.name })} />
        {(p.startDatum === diese || p.startDatum === naechste) && (
          <Segment label="Start" optionen={[[diese, 'Ab dieser Woche'], [naechste, 'Ab nächster']] as const} wert={p.startDatum} onWahl={(startDatum) => aendere({ startDatum })} />
        )}
        <PlusMinus label="Dauer" text={`${p.wochen} Wo.`} minusAus={p.wochen <= 1} plusAus={p.wochen >= 16} onMinus={() => aendere({ wochen: p.wochen - 1 })} onPlus={() => aendere({ wochen: p.wochen + 1 })} />
        <ul className="rounded-2xl bg-karte2 px-4">
          {WOCHENTAGE.map((name, tag) => (
            <li key={name} className={tag > 0 ? 'border-t border-linie' : ''}>
              <label className="flex min-h-12 items-center gap-3">
                <span className="w-7 font-semibold">{name}</span>
                <select
                  value={p.tage.find((t) => t.tag === tag)?.planId ?? ''}
                  onChange={(e) => aendere({ tage: [...p.tage.filter((t) => t.tag !== tag), ...(e.target.value ? [{ tag, planId: e.target.value }] : [])] })}
                  className="h-11 min-w-0 flex-1 bg-transparent text-right outline-none"
                >
                  <option value="">Pausentag</option>
                  {gruppen.map(([titel, plaene]) => (
                    <optgroup key={titel} label={titel}>
                      {plaene
                        .filter((x) => !x.ausgeblendet || p.tage.some((t) => t.planId === x.id))
                        .map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            </li>
          ))}
        </ul>
        {(
          [
            ['ausdauerSteigern', 'Ausdauer steigern', '+1 Intervall oder +10 % pro Woche'],
            ['gymExtraSatz', 'Gym: mehr Sätze', '+1 Satz alle 2 Wochen, höchstens +2'],
          ] as const
        ).map(([feld, titel, info]) => (
          <div key={feld} className="flex items-center gap-3">
            <div className="flex-1">
              <p className="text-[15px] font-medium">{titel}</p>
              <p className="text-[13px] text-grau">{info}</p>
            </div>
            <Schalter an={p[feld]} label={titel} onClick={() => aendere({ [feld]: !p[feld] })} />
          </div>
        ))}
        <button
          onClick={async () => {
            if (!confirm(`„${p.name}“ löschen? Pläne und Trainings bleiben erhalten.`)) return
            await db.programme.delete(p.id)
            onZu()
          }}
          className="tippbar min-h-12 rounded-2xl bg-karte2 text-[15px] text-[#ff453a]"
        >
          Programm löschen
        </button>
      </div>
    </Sheet>
  )
}
