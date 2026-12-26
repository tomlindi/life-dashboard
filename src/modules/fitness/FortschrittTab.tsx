// Fitness → Fortschritt: Woche im Vergleich, Gesamtkraft, Bestwerte, Belastung und Körperwerte.
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db, type GymEinheit, type Uebung } from '../../core/db'
import { tagPlus, tagVon, wochenStart, wocheVon } from '../../core/datum'
import { kurzDatum, zahl } from '../../core/format'
import Karte from '../../core/ui/Karte'
import { DIAGRAMM } from '../../core/ui/diagramm'
import Sheet from '../../core/ui/Sheet'
import { ZeitraumWahl, zeitraumAb, type ZeitraumLabel } from '../../core/ui/Zeitraum'
import { sportart } from './arten'
import { FARBE, Kennzahlen } from './Bausteine'
import Belastung from './Belastung'
import type { FitnessDaten } from './daten'
import { GewichtKarte, SchritteDiagramm, WorkoutDiagramm } from './Diagramme'
import { besteSitzung, gymWoche, kraftIndex, satzWert, sitzungen, verlaufPunkte } from './fortschritt'
import { satzText } from './gym/daten'
import Jahresansicht from './Jahresansicht'
import UhrAktivitaet from './UhrAktivitaet'

const differenz = (roh: number, einheit = '') => {
  const n = Math.round(roh * 10) / 10
  return `${n > 0 ? '+' : n < 0 ? '−' : '±'}${zahl(Math.abs(n))}${einheit}`
}

export default function FortschrittTab({ daten }: { daten: FitnessDaten }) {
  const { einheiten, workouts } = daten
  const uebungen = useLiveQuery(() => db.uebungen.toArray(), []) ?? []
  const [detail, setDetail] = useState<Uebung | null>(null)
  const [zeitraum, setZeitraum] = useState<ZeitraumLabel>('3M')

  const ws = wochenStart()
  const vor = tagPlus(ws, -7)
  const inWoche = (w: string) => workouts.filter((x) => wocheVon(tagVon(x.start)) === w)
  const [jetzt, vorher] = [ws, vor].map((w) => ({ trainings: inWoche(w).length, ...gymWoche(einheiten, w) }))
  const ausdauer = inWoche(ws).filter((w) => w.art !== 'Gym')
  const index = kraftIndex(einheiten)
  const trainiert = uebungen
    .map((u) => ({ u, bester: besteSitzung(sitzungen(einheiten, u.id)) }))
    .filter((x) => x.bester)
    .sort((a, b) => a.u.name.localeCompare(b.u.name, 'de'))

  return (
    <>
      <Karte titel="Diese Woche" akzent={FARBE}>
        <Kennzahlen
          werte={[
            { wert: String(jetzt.trainings), label: 'Trainings', zusatz: differenz(jetzt.trainings - vorher.trainings) },
            { wert: String(jetzt.saetze), label: 'Sätze', zusatz: differenz(jetzt.saetze - vorher.saetze) },
            { wert: `${zahl(jetzt.volumen / 1000)} t`, label: 'Volumen', zusatz: differenz((jetzt.volumen - vorher.volumen) / 1000, ' t') },
          ]}
        />
      </Karte>

      {ausdauer.length > 0 && (
        <Karte titel="Ausdauer diese Woche" akzent={FARBE}>
          <ul>
            {[...new Set(ausdauer.map((w) => w.art))].map((art) => {
              const sp = sportart(art)
              const liste = ausdauer.filter((w) => w.art === art)
              const km = liste.reduce((s, w) => s + (w.distanzKm ?? 0), 0)
              return (
                <li key={art} className="flex min-h-12 items-center gap-3">
                  <sp.icon size={20} color={sp.farbe} />
                  <span className="flex-1 text-[16px]">{art}</span>
                  <span className="text-[14px] text-grau">
                    {liste.length}× · {liste.reduce((s, w) => s + w.dauerMin, 0)} Min{km > 0 && ` · ${zahl(km)} km`}
                  </span>
                </li>
              )
            })}
          </ul>
        </Karte>
      )}

      {index.length >= 2 && (
        <Karte titel="Gesamtkraft" akzent={FARBE} rechts={<span className="text-[17px] font-bold">{differenz(index[index.length - 1].wert, ' %')}</span>}>
          <ZeitraumWahl wert={zeitraum} onWahl={setZeitraum} />
          <Verlauf punkte={index} zeitraum={zeitraum} einheit="%" />
        </Karte>
      )}

      {trainiert.length > 0 && (
        <Karte titel="Bestwerte" akzent={FARBE}>
          <ul>
            {trainiert.map(({ u, bester }, i) => (
              <li key={u.id}>
                <button onClick={() => setDetail(u)} className={`tippbar flex min-h-14 w-full items-center gap-2 text-left ${i > 0 ? 'border-t border-linie' : ''}`}>
                  <span className="min-w-0 flex-1 text-[17px]">{u.name}</span>
                  <span className="shrink-0 text-[15px] font-semibold">{satzText(bester!.bester, bester!.messung)}</span>
                  <ChevronRight size={16} className="text-grau" />
                </button>
              </li>
            ))}
          </ul>
        </Karte>
      )}

      <Belastung workouts={workouts} />
      <Jahresansicht workouts={workouts} />
      <WorkoutDiagramm />
      <GewichtKarte />
      <SchritteDiagramm />
      <UhrAktivitaet />

      {detail && <UebungDetail uebung={detail} einheiten={einheiten} onZu={() => setDetail(null)} />}
    </>
  )
}

/** Linie auf echter Zeitachse. */
function Verlauf({ punkte, zeitraum, einheit }: { punkte: { start: string; wert: number }[]; zeitraum: ZeitraumLabel; einheit: string }) {
  const ab = zeitraumAb(zeitraum)
  const daten = punkte.filter((p) => tagVon(p.start) >= ab).map((p) => ({ zeit: Date.parse(p.start), wert: p.wert }))
  if (daten.length < 2) return <p className="text-[14px] text-grau">Zu wenige Werte in diesem Zeitraum.</p>
  const tag = (t: number) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })
  return (
    <div className="h-44">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={daten} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
          <XAxis dataKey="zeit" type="number" domain={['dataMin', 'dataMax']} tickFormatter={tag} tickCount={4} tick={{ fill: '#8e8e93', fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis domain={['auto', 'auto']} tickFormatter={(v) => zahl(Number(v))} tick={{ fill: '#8e8e93', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ background: 'var(--color-hinweis)', border: 'none', borderRadius: 12, color: 'var(--color-text)', fontSize: 13 }}
            itemStyle={{ color: 'var(--color-text)' }}
            labelFormatter={(t) => tag(Number(t))}
            formatter={(v) => [`${zahl(Number(v))} ${einheit}`, '']}
            separator=""
          />
          <Line type="linear" dataKey="wert" {...DIAGRAMM} stroke={FARBE} strokeWidth={3} dot={{ r: 3, fill: FARBE }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function UebungDetail({ uebung, einheiten, onZu }: { uebung: Uebung; einheiten: GymEinheit[]; onZu: () => void }) {
  const [zeitraum, setZeitraum] = useState<ZeitraumLabel>('3M')
  const liste = sitzungen(einheiten, uebung.id)
  const bester = besteSitzung(liste)
  if (!bester) return null
  const letzte = liste[liste.length - 1]
  const mitGewicht = !bester.messung && !!bester.bester.kg
  const einheit = bester.messung === 'zeit' ? 's' : bester.messung === 'strecke' ? 'm' : mitGewicht ? 'kg' : 'Wdh'
  return (
    <Sheet titel={uebung.name} offen onZu={onZu}>
      <div className="flex flex-col gap-4">
        <Kennzahlen
          werte={[
            { wert: satzText(bester.bester, bester.messung), label: 'Bestwert' },
            ...(mitGewicht ? [{ wert: `${zahl(satzWert(bester.bester))} kg`, label: 'Geschätztes Max.' }] : []),
            { wert: satzText(letzte.bester, letzte.messung), label: 'Letztes Mal' },
          ]}
        />
        <div>
          <ZeitraumWahl wert={zeitraum} onWahl={setZeitraum} />
          <Verlauf punkte={verlaufPunkte(liste)} zeitraum={zeitraum} einheit={einheit} />
        </div>
        <ul className="space-y-2">
          {[...liste].reverse().map((s) => (
            <li key={s.einheitId} className="rounded-2xl bg-karte2 p-3">
              <p className="mb-1 text-[13px] text-grau">{kurzDatum(tagVon(s.start))}</p>
              <p className="text-[15px]">{s.saetze.map((x) => satzText(x, s.messung)).join('  ·  ')}</p>
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  )
}
