// Karte "Body Battery" auf Körper: wie voll du heute geladen bist, was der Tag schon gekostet hat
// und die letzten 14 Tage als Balken vom Tiefst- zum Höchstwert. Ohne Werte erscheint die Karte nicht.
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { heute, kurzerWochentag, letzteTage } from '../../core/datum'
import { kurzDatum, zahl } from '../../core/format'
import { useHealthTage } from '../../core/healthDaten'
import Karte from '../../core/ui/Karte'

const FARBE = '#0A84FF'
const achse = { tick: { fill: '#8e8e93', fontSize: 11 }, axisLine: false, tickLine: false } as const
const tooltipStil = { background: 'var(--color-hinweis)', border: 'none', borderRadius: 12, color: 'var(--color-text)', fontSize: 13 }

export default function BodyBatteryKarte() {
  const werte = useHealthTage(['bodyBattery', 'bodyBatteryMin', 'bodyBatteryJetzt'], 14)
  const daten = letzteTage(14).map((tag) => {
    const max = werte.bodyBattery?.get(tag)
    const min = werte.bodyBatteryMin?.get(tag)
    return { tag, max, min, spanne: max === undefined ? undefined : ([min ?? max, max] as [number, number]) }
  })
  // Heute, sonst der letzte Tag mit Werten
  const letzter = daten.filter((d) => d.max !== undefined).at(-1)
  if (!letzter) return null
  const istHeute = letzter.tag === heute()
  const jetzt = werte.bodyBatteryJetzt?.get(letzter.tag)
  const gekostet = jetzt === undefined ? undefined : Math.max(0, letzter.max! - jetzt)

  return (
    <Karte titel="Body Battery" akzent={FARBE}>
      <p className="text-[15px] font-semibold">
        {istHeute ? '' : `${kurzDatum(letzter.tag)}: `}Morgens geladen auf {zahl(letzter.max!, 0)}
        {jetzt !== undefined && ` · ${istHeute ? 'jetzt' : 'zuletzt'} ${zahl(jetzt, 0)}`}
        {letzter.min !== undefined && ` · Tiefstwert ${zahl(letzter.min, 0)}`}
      </p>
      {gekostet !== undefined && (
        <p className="mt-0.5 text-[13px] text-grau">
          {istHeute ? 'Der Tag hat bisher' : 'Der Tag hat'} {zahl(gekostet, 0)} gekostet
        </p>
      )}
      <div className="mt-3 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={daten} margin={{ top: 8, right: 4, left: -10, bottom: 0 }}>
            <XAxis dataKey="tag" tickFormatter={(t) => kurzerWochentag(String(t))} interval={0} {...achse} />
            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} {...achse} width={44} />
            <Tooltip
              contentStyle={tooltipStil}
              itemStyle={{ color: 'var(--color-text)' }}
              cursor={{ fill: 'var(--color-linie)' }}
              formatter={(v) => [Array.isArray(v) ? `${v[0]} bis ${v[1]}` : String(v), 'Body Battery']}
              labelFormatter={(t) => kurzDatum(String(t))}
            />
            <Bar dataKey="spanne" radius={5} maxBarSize={14} minPointSize={4}>
              {daten.map((d) => (
                <Cell key={d.tag} fill={FARBE} fillOpacity={d.tag === heute() ? 1 : 0.45} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[12px] leading-snug text-grau">Letzte 14 Tage: Balken vom Tiefstwert bis zum Höchstwert.</p>
    </Karte>
  )
}
