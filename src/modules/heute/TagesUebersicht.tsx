// Zwei Karten auf Heute: Aktivität (Schritte als Balken, umschaltbar) und Gewohnheiten (Wochenraster zum Abhaken).
// (Termine/Erinnerungen: siehe modules/kalender/Widgets.tsx)
import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check } from 'lucide-react'
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db } from '../../core/db'
import { useSchrittziel, useWochenziel } from '../../core/einstellungen'
import { ohneDoppelte } from '../fitness/workouts'
import { heute, kurzerWochentag, letzteTage, tagPlus, tagVon, wochenStart } from '../../core/datum'
import { kurzDatum, zahl } from '../../core/format'
import Karte from '../../core/ui/Karte'
import { SPANNE } from './karten'
import { DIAGRAMM } from '../../core/ui/diagramm'

const ROSA = '#ff375f'
const GRUEN = '#30d158'

/** Gemeinsames Aussehen der Achse: dezent, ohne Linien */
const achse = { tick: { fill: '#8e8e93', fontSize: 12 }, axisLine: false, tickLine: false } as const

type Bereich = 'woche' | '1m' | '3m' | '1j'
const BEREICHE: { id: Bereich; name: string }[] = [
  { id: 'woche', name: 'Woche' },
  { id: '1m', name: '1M' },
  { id: '3m', name: '3M' },
  { id: '1j', name: '1J' },
]

interface Balken {
  schluessel: string
  name: string // Beschriftung unter dem Balken
  titel: string // Kopfzeile im Tooltip
  wert: number | null // null = nichts eingetragen
}

/** Durchschnitt der Tage mit Eintrag (Tage ohne Eintrag zählen nicht), sonst null. */
function schnitt(werte: number[]): number | null {
  return werte.length ? Math.round(werte.reduce((a, b) => a + b, 0) / werte.length) : null
}

/** Die Balken zum gewählten Bereich: Woche/1M pro Tag, 3M Ø pro Woche (13), 1J Ø pro Monat (12). */
function baue(bereich: Bereich, proTag: Map<string, number>): Balken[] {
  if (bereich === 'woche' || bereich === '1m') {
    return letzteTage(bereich === 'woche' ? 7 : 30).map((tag) => ({
      schluessel: tag,
      name: bereich === 'woche' ? kurzerWochentag(tag) : `${Number(tag.slice(8))}.${Number(tag.slice(5, 7))}.`,
      titel: kurzDatum(tag),
      wert: proTag.get(tag) ?? null,
    }))
  }
  if (bereich === '3m') {
    return Array.from({ length: 13 }, (_, i) => {
      const start = tagPlus(wochenStart(), (i - 12) * 7)
      const werte = Array.from({ length: 7 }, (_, t) => proTag.get(tagPlus(start, t))).filter((w): w is number => w !== undefined)
      return { schluessel: start, name: `${Number(start.slice(8))}.${Number(start.slice(5, 7))}.`, titel: `Ø Woche ab ${kurzDatum(start)}`, wert: schnitt(werte) }
    })
  }
  const jetzt = new Date()
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(jetzt.getFullYear(), jetzt.getMonth() - (11 - i), 1, 12)
    const monat = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const werte = [...proTag].filter(([tag]) => tag.startsWith(monat)).map(([, w]) => w)
    return {
      schluessel: monat,
      name: d.toLocaleDateString('de-DE', { month: 'short' }).replace('.', ''),
      titel: `Ø ${d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}`,
      wert: schnitt(werte),
    }
  })
}

/** Wie viele Beschriftungen übersprungen werden, damit sie bei 375 px nicht überlappen */
const INTERVALL: Record<Bereich, number> = { woche: 0, '1m': 5, '3m': 2, '1j': 1 }

export function Aktivitaet() {
  const tag = heute()
  const [bereich, setBereich] = useState<Bereich>('woche')
  const alleSchritte = useLiveQuery(() => db.schritte.toArray(), [])
  const workouts = useLiveQuery(async () => ohneDoppelte(await db.workouts.toArray()), [])
  const heutige = (workouts ?? []).filter((w) => tagVon(w.start) === tag)
  const dieseWoche = (workouts ?? []).filter((w) => tagVon(w.start) >= wochenStart()).length
  const [wochenziel] = useWochenziel() // einstellbar im Bereich Fitness
  const [schrittziel] = useSchrittziel()

  // Nur Tage mit Schritten zählen als Eintrag
  const proTag = useMemo(() => new Map((alleSchritte ?? []).filter((s) => s.anzahl > 0).map((s) => [s.datum, s.anzahl])), [alleSchritte])
  const daten = useMemo(() => baue(bereich, proTag), [bereich, proTag])
  const hoechster = Math.max(schrittziel, ...daten.map((d) => d.wert ?? 0))

  const umschalter = (
    <div role="group" aria-label="Zeitraum" className="flex shrink-0 rounded-full bg-karte2 p-0.5">
      {BEREICHE.map((b) => (
        <button
          key={b.id}
          type="button"
          onClick={() => setBereich(b.id)}
          aria-pressed={bereich === b.id}
          className={`tippbar min-h-8 rounded-full px-2.5 text-[12px] font-semibold ${bereich === b.id ? 'bg-segment' : 'text-grau'}`}
        >
          {b.name}
        </button>
      ))}
    </div>
  )

  return (
    <Karte titel="Aktivität" akzent={ROSA} rechts={umschalter} className={SPANNE.breit}>
      <div className="h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={daten} margin={{ top: 8, right: 12, left: 12, bottom: 0 }}>
            <XAxis dataKey="name" interval={INTERVALL[bereich]} {...achse} />
            <YAxis hide domain={[0, Math.ceil((hoechster * 1.1) / 1000) * 1000]} />
            <Tooltip
              cursor={false}
              itemStyle={{ color: 'var(--color-text)' }} contentStyle={{ background: 'var(--color-hinweis)', border: 'none', borderRadius: 12, color: 'var(--color-text)', fontSize: 13 }}
              formatter={(v) => [Number(v).toLocaleString('de-DE'), 'Schritte']}
              labelFormatter={(_, p) => p?.[0]?.payload?.titel ?? ''}
            />
            <ReferenceLine y={schrittziel} stroke="#8e8e93" strokeDasharray="4 4" />
            <Bar {...DIAGRAMM} dataKey="wert" radius={[4, 4, 4, 4]} minPointSize={2}>
              {daten.map((d) => (
                <Cell key={d.schluessel} fill={ROSA} fillOpacity={d.wert !== null && d.wert >= schrittziel ? 1 : 0.6} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 text-[12px] text-grau">Gestrichelt: Ziel {schrittziel.toLocaleString('de-DE')} Schritte</p>
      <div className="mt-2 space-y-0.5 border-t border-linie pt-2 text-[13px] text-grau">
        <p className="truncate">
          {heutige.length === 0
            ? 'Heute noch kein Workout'
            : heutige.map((w) => `${w.art} · ${w.dauerMin} Min${w.distanzKm ? ` · ${zahl(w.distanzKm, 2)} km` : ''}`).join(', ')}
        </p>
        <p>
          Diese Woche {dieseWoche} von {wochenziel} Workouts
        </p>
      </div>
    </Karte>
  )
}

export function Habits() {
  const tag = heute()
  const start = wochenStart()
  const tage = Array.from({ length: 7 }, (_, i) => tagPlus(start, i))
  const habits = useLiveQuery(() => db.habits.orderBy('sortierung').toArray(), [])
  const haken = useLiveQuery(() => db.habitEintraege.where('datum').between(start, tagPlus(start, 6), true, true).toArray(), [start])
  const erledigt = new Set((haken ?? []).map((h) => `${h.habitId}|${h.datum}`))

  async function umschalten(habitId: string, datum: string) {
    if (erledigt.has(`${habitId}|${datum}`)) await db.habitEintraege.delete([habitId, datum])
    else await db.habitEintraege.put({ habitId, datum })
  }

  if (!habits || habits.length === 0) return null
  const heuteFertig = habits.filter((h) => erledigt.has(`${h.id}|${tag}`)).length
  // Name (flexibel) und sieben Tage à 32 px
  const spalten = { gridTemplateColumns: 'minmax(0,1fr) repeat(7, 30px)' }

  return (
    <Karte titel="Gewohnheiten" akzent={GRUEN} className={SPANNE.halb} rechts={<span className="text-[13px] text-grau">heute {heuteFertig}/{habits.length}</span>}>
      <div className="grid items-center" style={spalten}>
        <span />
        {tage.map((d) => (
          <span key={d} className={`text-center text-[12px] ${d === tag ? 'font-bold text-text' : 'text-grau'}`}>
            {kurzerWochentag(d).slice(0, 2)}
          </span>
        ))}
        {habits.map((h) => (
          <div key={h.id} className="contents">
            <span className="flex min-w-0 items-center gap-1.5 pr-1.5">
              <span className="text-[18px]">{h.emoji}</span>
              <span className="line-clamp-2 min-w-0 text-[13px] font-medium leading-tight [overflow-wrap:anywhere]">{h.name}</span>
            </span>
            {tage.map((d) => {
              const fertig = erledigt.has(`${h.id}|${d}`)
              const zukunft = d > tag
              return (
                <button
                  key={d}
                  type="button"
                  disabled={zukunft}
                  onClick={() => umschalten(h.id, d)}
                  aria-pressed={fertig}
                  aria-label={`${h.name}, ${kurzDatum(d)}`}
                  className={`tippbar flex h-10 w-[30px] items-center justify-center rounded-xl ${d === tag ? 'bg-karte2' : ''} ${zukunft ? 'opacity-30' : ''}`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full ${fertig ? '' : 'bg-leer'}`}
                    style={fertig ? { background: GRUEN } : undefined}
                  >
                    {fertig && <Check size={14} strokeWidth={3} color="#000" />}
                  </span>
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </Karte>
  )
}
