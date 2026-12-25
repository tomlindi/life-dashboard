// Lauf-Seite: hochgerechnete Bestzeiten (5 und 10 km), VO2max und Pace-Verlauf.
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Workout } from '../../core/db'
import { heute, tagPlus, tagVon } from '../../core/datum'
import { kurzDatum, zahl } from '../../core/format'
import { useHealthVerlauf } from '../../core/healthDaten'
import Karte from '../../core/ui/Karte'
import { pace } from './arten'

/** 1450 Sekunden -> "24:10", ab einer Stunde "1:02:05" */
function zeit(sekunden: number): string {
  const s = Math.round(sekunden)
  const zwei = (n: number) => String(n).padStart(2, '0')
  const std = Math.floor(s / 3600)
  const min = Math.floor((s % 3600) / 60)
  return std ? `${std}:${zwei(min)}:${zwei(s % 60)}` : `${min}:${zwei(s % 60)}`
}

function Kachel({ label, wert, sub }: { label: string; wert: string; sub: string }) {
  return (
    <div className="rounded-2xl bg-karte2 p-3">
      <p className="text-[12px] text-grau">{label}</p>
      <p className="text-[20px] font-bold text-[#ffd60a]">{wert}</p>
      <p className="text-[11px] text-grau">{sub}</p>
    </div>
  )
}

/** Zusätzliche Kacheln für die Bestwerte-Karte. `laeufe` = Läufe mit Distanz und Dauer. */
export function LaufKacheln({ laeufe }: { laeufe: Workout[] }) {
  const vo2 = useHealthVerlauf('vo2max').at(-1)
  return (
    <>
      {[5, 10].map((km) => {
        // Der Lauf ab dieser Distanz mit der schnellsten Ø-Pace, auf genau diese Distanz umgerechnet
        const bester = laeufe.filter((w) => w.distanzKm! >= km).sort((a, b) => a.dauerMin / a.distanzKm! - b.dauerMin / b.distanzKm!)[0]
        if (!bester) return null
        return (
          <Kachel
            key={km}
            label={`${km} km in`}
            wert={`~${zeit((bester.dauerMin / bester.distanzKm!) * km * 60)}`}
            sub={`Ø-Pace eines ${zahl(bester.distanzKm!)}-km-Laufs · ${kurzDatum(tagVon(bester.start))}`}
          />
        )
      })}
      {vo2 && <Kachel label="VO2max" wert={zahl(vo2.wert)} sub={`Stand ${kurzDatum(vo2.datum)}`} />}
    </>
  )
}

/** Ø Pace jedes Laufs der letzten 6 Monate. Die Achse ist gedreht: oben = schneller. */
export function PaceVerlauf({ laeufe, farbe }: { laeufe: Workout[]; farbe: string }) {
  const ab = tagPlus(heute(), -182)
  const daten = laeufe
    .filter((w) => tagVon(w.start) >= ab)
    .map((w) => ({ x: Date.parse(w.start), pace: w.dauerMin / w.distanzKm!, km: w.distanzKm!, tag: tagVon(w.start) }))
    .sort((a, b) => a.x - b.x)
  if (daten.length < 2) return null

  const text = (minProKm: number) => pace(minProKm, 1)!.replace(' /km', '')
  // Achse in Viertel- bis Ganzminuten-Schritten, damit die Beschriftung rund bleibt
  const min = Math.min(...daten.map((d) => d.pace))
  const max = Math.max(...daten.map((d) => d.pace))
  const schritt = max - min > 2 ? 1 : max - min > 1 ? 0.5 : 0.25
  const unten = Math.floor(min / schritt) * schritt
  const anzahl = Math.max(1, Math.ceil((max - unten) / schritt))
  const marken = Array.from({ length: anzahl + 1 }, (_, i) => unten + i * schritt)

  return (
    <Karte titel="Pace-Verlauf" akzent={farbe}>
      <p className="-mt-2 mb-1 text-[12px] text-grau">Ø Pace je Lauf (min/km), oben ist schneller.</p>
      <div className="h-44">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={daten} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="x"
              type="number"
              domain={['dataMin', 'dataMax']}
              tickCount={4}
              tickFormatter={(x) => new Date(Number(x)).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}
              tick={{ fill: '#8e8e93', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis reversed interval={0} domain={[marken[0], marken[marken.length - 1]]} ticks={marken} tickFormatter={(v) => text(Number(v))} tick={{ fill: '#8e8e93', fontSize: 11 }} axisLine={false} tickLine={false} width={36} />
            <Tooltip
              itemStyle={{ color: 'var(--color-text)' }}
              contentStyle={{ background: 'var(--color-hinweis)', border: 'none', borderRadius: 12, color: 'var(--color-text)', fontSize: 13 }}
              formatter={(v, _, p) => [`${text(Number(v))} /km · ${zahl(p.payload.km)} km`, 'Pace']}
              labelFormatter={(_, p) => (p?.[0]?.payload?.tag ? kurzDatum(p[0].payload.tag) : '')}
            />
            <Line type="monotone" dataKey="pace" stroke={farbe} strokeWidth={2.5} dot={daten.length <= 40 ? { r: 3, fill: farbe } : false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Karte>
  )
}
