// Schlafzeiten: wann du in den letzten 14 Nächten eingeschlafen und aufgewacht bist, als schwebende Balken.
// Die y-Achse zählt Minuten ab 18:00, damit 23:30 und 00:30 direkt nebeneinander liegen.
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { kurzerWochentag, letzteTage, uhrzeit } from '../../core/datum'
import { kurzDatum, mittel } from '../../core/format'
import type { Nacht } from '../../core/health'
import { minutenAus, schnittUhrzeit, uhrAus } from '../../core/schlafenszeit'
import Karte from '../../core/ui/Karte'
import { DIAGRAMM } from '../../core/ui/diagramm'

const FARBE = '#5e5ce6'
const AB = 18 * 60 // Nullpunkt der y-Achse

/** Uhrzeit eines ISO-Zeitpunkts als Minuten seit 18:00. */
const seit18 = (iso: string) => {
  const d = new Date(iso)
  return (d.getHours() * 60 + d.getMinutes() - AB + 1440) % 1440
}

export default function Schlafzeiten({ naechte }: { naechte: Nacht[] }) {
  const tage = letzteTage(14)
  const nachDatum = new Map(naechte.filter((n) => n.einschlafen && n.aufwachen).map((n) => [n.datum, n]))
  const mitZeiten = tage.map((t) => nachDatum.get(t)).filter((n): n is Nacht => n !== undefined)
  if (mitZeiten.length < 3) return null

  const daten = tage.map((tag) => {
    const n = nachDatum.get(tag)
    let zeit: [number, number] | undefined
    if (n) {
      const start = seit18(n.einschlafen)
      const ende = seit18(n.aufwachen)
      zeit = [start, ende < start ? ende + 1440 : ende]
    }
    return { tag, name: kurzerWochentag(tag).slice(0, 2), zeit, text: n ? `${uhrzeit(n.einschlafen)}–${uhrzeit(n.aufwachen)}` : '' }
  })

  const einschlafen = schnittUhrzeit(mitZeiten.map((n) => n.einschlafen))!
  const aufwachen = schnittUhrzeit(mitZeiten.map((n) => n.aufwachen))!
  // Regelmäßigkeit: wie weit die Einschlafzeit im Mittel vom Durchschnitt abweicht
  const schnitt = (minutenAus(einschlafen)! - AB + 1440) % 1440
  const abweichung = Math.round(mittel(mitZeiten.map((n) => Math.abs(((seit18(n.einschlafen) - schnitt + 2160) % 1440) - 720)))!)
  const abweichungFarbe = abweichung <= 30 ? '#30d158' : abweichung <= 60 ? '#ffd60a' : '#ff9f0a'

  // Achse auf volle 2 Stunden runden
  const werte = daten.flatMap((d) => d.zeit ?? [])
  const unten = Math.floor(Math.min(...werte) / 120) * 120
  const oben = Math.ceil(Math.max(...werte) / 120) * 120
  const ticks = Array.from({ length: (oben - unten) / 120 + 1 }, (_, i) => unten + 120 * i)

  const kennzahlen = [
    { name: 'Ø Einschlafen', wert: einschlafen },
    { name: 'Ø Aufwachen', wert: aufwachen },
    { name: 'Regelmäßigkeit', wert: `±${abweichung} min`, farbe: abweichungFarbe },
  ]

  return (
    <Karte titel="Schlafzeiten" akzent={FARBE} rechts={<span className="text-[12px] text-grau">14 Nächte</span>}>
      <div className="mb-3 grid grid-cols-3 gap-2">
        {kennzahlen.map((k) => (
          <div key={k.name} className="rounded-2xl bg-karte2 px-2 py-2 text-center">
            <p className="text-[17px] font-semibold" style={{ color: k.farbe }}>
              {k.wert}
            </p>
            <p className="text-[11px] text-grau">{k.name}</p>
          </div>
        ))}
      </div>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={daten} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
            <XAxis dataKey="name" tick={{ fill: '#8e8e93', fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
            {/* reversed: früh oben, spät unten */}
            <YAxis
              type="number"
              reversed
              domain={[unten, oben]}
              ticks={ticks}
              interval={0}
              tickFormatter={(v) => uhrAus(Number(v) + AB)}
              tick={{ fill: '#8e8e93', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={40}
            />
            <Tooltip
              cursor={false}
              itemStyle={{ color: 'var(--color-text)' }}
              contentStyle={{ background: 'var(--color-hinweis)', border: 'none', borderRadius: 12, color: 'var(--color-text)', fontSize: 13 }}
              formatter={(_, __, p) => [p.payload.text, 'Schlaf']}
              labelFormatter={(_, p) => (p?.[0]?.payload?.tag ? kurzDatum(p[0].payload.tag) : '')}
            />
            <Bar {...DIAGRAMM} dataKey="zeit" fill={FARBE} radius={5} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Karte>
  )
}
