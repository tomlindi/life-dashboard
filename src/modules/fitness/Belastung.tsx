// Karte "Trainingsbelastung": Belastungspunkte pro Woche (letzte 8 Wochen) und ob diese Woche passt.
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { belastung, wochenBewertung, type Bewertung } from '../../core/belastung'
import type { Workout } from '../../core/db'
import { heute, tagPlus, tagVon, wochenStart, wocheVon } from '../../core/datum'
import { kurzDatum } from '../../core/format'
import Karte from '../../core/ui/Karte'

const FARBEN: Record<Bewertung, string> = { 'zu wenig': '#64d2ff', 'genau richtig': '#30d158', 'zu viel': '#ff453a', 'zu wenig Daten': '#8e8e93' }

export default function Belastung({ workouts }: { workouts: Workout[] }) {
  const ws = wochenStart()
  const wochen = Array.from({ length: 8 }, (_, i) => tagPlus(ws, -7 * (7 - i)))
  if (!workouts.some((w) => tagVon(w.start) >= wochen[0])) return null

  const daten = wochen.map((start) => ({
    start,
    name: kurzDatum(start).replace(/^\w+\.,\s*/, ''),
    punkte: workouts.filter((w) => wocheVon(tagVon(w.start)) === start).reduce((s, w) => s + belastung(w), 0),
  }))
  const punkte = daten[7].punkte
  const { bewertung } = wochenBewertung(punkte, daten.slice(3, 7).map((d) => d.punkte))
  // Solange die Woche noch läuft, ist "zu wenig" nur ein Zwischenstand
  const laeuftNoch = heute() < tagPlus(ws, 6)
  const urteil = laeuftNoch && bewertung === 'zu wenig' ? 'noch zu wenig' : bewertung

  return (
    <Karte titel="Trainingsbelastung" akzent="#ff375f">
      <p className="text-[17px] font-semibold">
        Diese Woche {punkte.toLocaleString('de-DE')} Punkte · <span className="whitespace-nowrap" style={{ color: FARBEN[bewertung] }}>{urteil}</span>
      </p>
      <p className="mt-0.5 text-[12px] text-grau">Vergleich mit dem Schnitt der 4 Wochen davor. Mit Pulszonen von Garmin am genauesten.</p>
      <div className="mt-2 h-36">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={daten} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
            <XAxis dataKey="name" tick={{ fill: '#8e8e93', fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
            <Tooltip
              cursor={false}
              itemStyle={{ color: 'var(--color-text)' }}
              contentStyle={{ background: 'var(--color-hinweis)', border: 'none', borderRadius: 12, color: 'var(--color-text)', fontSize: 13 }}
              formatter={(v) => [`${Number(v).toLocaleString('de-DE')} Punkte`, 'Belastung']}
              labelFormatter={(_, p) => (p?.[0]?.payload?.start ? `Woche ab ${kurzDatum(p[0].payload.start)}` : '')}
            />
            <Bar dataKey="punkte" radius={[6, 6, 6, 6]} minPointSize={3}>
              {daten.map((d) => (
                <Cell key={d.start} fill={d.start === ws ? FARBEN[bewertung] : 'var(--color-leer)'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Karte>
  )
}
