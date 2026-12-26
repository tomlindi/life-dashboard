// Karte "Ausdauer-Trend" auf Körper: VO2max und Ruhepuls untereinander über denselben Zeitraum.
// Steigt VO2max und sinkt der Ruhepuls, wird die Ausdauer in der Regel besser. Ab 3 Monaten als Wochenschnitt.
import { useState } from 'react'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { heute, wocheVon } from '../../core/datum'
import { kurzDatum, zahl } from '../../core/format'
import { useHealthVerlauf } from '../../core/healthDaten'
import { wochenSchnitte } from '../../core/koerper'
import { DIAGRAMM } from '../../core/ui/diagramm'
import Karte from '../../core/ui/Karte'
import { ZeitraumWahl, zeitraumAb, type ZeitraumLabel } from '../../core/ui/Zeitraum'
import { ROT } from './farben'

const achse = { tick: { fill: '#8e8e93', fontSize: 11 }, axisLine: false, tickLine: false } as const
const mittag = (tag: string) => Date.parse(tag + 'T12:00:00')
const datum = (t: number) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })

function Reihe({ titel, werte, farbe, bereich, gutWenn, stellen }: { titel: string; werte: { datum: string; wert: number }[]; farbe: string; bereich: [number, number]; gutWenn: 'hoch' | 'tief'; stellen: number }) {
  if (werte.length < 2) return <p className="mt-3 text-[13px] text-grau">{titel}: zu wenige Werte in diesem Zeitraum.</p>
  const d = Math.round((werte.at(-1)!.wert - werte[0].wert) * 10 ** stellen) / 10 ** stellen
  const gut = gutWenn === 'hoch' ? d > 0 : d < 0
  return (
    <div className="mt-3">
      <p className="flex items-baseline justify-between text-[14px]">
        <span>
          {titel} <b>{zahl(werte.at(-1)!.wert, stellen)}</b>
        </span>
        <span className="font-semibold" style={{ color: d === 0 ? 'var(--color-grau)' : gut ? '#30d158' : '#ff9f0a' }}>
          {d === 0 ? 'gleich' : `${d > 0 ? '+' : '−'}${zahl(Math.abs(d), stellen)}`}
        </span>
      </p>
      <div className="h-28">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={werte.map((w) => ({ x: mittag(w.datum), wert: w.wert, datum: w.datum }))} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <XAxis dataKey="x" type="number" domain={bereich} tickCount={4} tickFormatter={(t) => datum(Number(t))} {...achse} />
            <YAxis domain={[(min: number) => Math.floor(min - 1), (max: number) => Math.ceil(max + 1)]} tickCount={3} allowDecimals={false} {...achse} width={44} />
            <Tooltip
              contentStyle={{ background: 'var(--color-hinweis)', border: 'none', borderRadius: 12, color: 'var(--color-text)', fontSize: 13 }}
              formatter={(v) => [zahl(Number(v), stellen), titel]}
              labelFormatter={(_, p) => (p?.[0]?.payload?.datum ? kurzDatum(p[0].payload.datum) : '')}
            />
            <Line {...DIAGRAMM} type="monotone" dataKey="wert" stroke={farbe} strokeWidth={3} dot={werte.length <= 20 ? { r: 3, fill: farbe } : false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export default function TrendKarte() {
  const [zeitraum, setZeitraum] = useState<ZeitraumLabel>('3M')
  const vo2 = useHealthVerlauf('vo2max')
  const puls = useHealthVerlauf('ruhepuls')
  if (vo2.length < 2 && puls.length < 2) return null
  const ab = zeitraumAb(zeitraum)
  const teil = (w: typeof vo2) => {
    const drin = w.filter((x) => x.datum >= ab)
    return zeitraum === '1M' ? drin : wochenSchnitte(drin, wocheVon)
  }
  const [v, p] = [teil(vo2), teil(puls)]
  const erster = [...v, ...p].map((x) => x.datum).sort()[0] ?? heute()
  const bereich: [number, number] = [mittag(erster), mittag(heute())]
  return (
    <Karte titel="Ausdauer-Trend" akzent="#30d158">
      <ZeitraumWahl wert={zeitraum} onWahl={setZeitraum} />
      {vo2.length > 0 && <Reihe titel="VO2max" werte={v} farbe="#30d158" bereich={bereich} gutWenn="hoch" stellen={1} />}
      <Reihe titel="Ruhepuls" werte={p} farbe={ROT} bereich={bereich} gutWenn="tief" stellen={0} />
      <p className="mt-3 text-[13px] text-grau">Steigt VO2max und sinkt der Ruhepuls, wird deine Ausdauer in der Regel besser.</p>
    </Karte>
  )
}
