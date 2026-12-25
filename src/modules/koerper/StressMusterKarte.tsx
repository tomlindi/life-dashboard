// Karte "Stress-Muster" auf Körper: an welchen Wochentagen dein Stress (Garmin) am höchsten ist, verglichen über
// die letzten 8 Wochen, dazu Schultage gegen Wochenende und Klausurtage. Unter 7 Tagen mit Werten ausgeblendet.
import { useLiveQuery } from 'dexie-react-hooks'
import { Bar, BarChart, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db } from '../../core/db'
import { heute, tagPlus, tagVon } from '../../core/datum'
import { kurzDatum, mittel, zahl } from '../../core/format'
import { useHealthVerlauf } from '../../core/healthDaten'
import Karte from '../../core/ui/Karte'
import { istKlausurTermin } from '../schule/klausuren'

const FARBE = '#FF9F0A'
const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
const achse = { tick: { fill: '#8e8e93', fontSize: 11 }, axisLine: false, tickLine: false } as const
const tooltipStil = { background: 'var(--color-hinweis)', border: 'none', borderRadius: 12, color: 'var(--color-text)', fontSize: 13 }
const wochentag = (tag: string) => (new Date(tag + 'T12:00:00').getDay() + 6) % 7 // Montag = 0

/** Eine Vergleichszeile: nur Gruppen mit Werten, ganz ohne Werte erscheint sie nicht. */
function Vergleich({ gruppen }: { gruppen: { name: string; werte: number[] }[] }) {
  const da = gruppen.filter((g) => g.werte.length > 0)
  if (!da.length) return null
  return (
    <div className="flex gap-2">
      {da.map((g) => (
        <div key={g.name} className="min-w-0 flex-1 rounded-xl bg-karte2 px-3 py-2">
          <p className="truncate text-[12px] text-grau">{g.name}</p>
          <p className="text-[20px] font-bold leading-tight">Ø {zahl(mittel(g.werte)!, 0)}</p>
        </div>
      ))}
    </div>
  )
}

export default function StressMusterKarte() {
  const ab = tagPlus(heute(), -55)
  const stress = useHealthVerlauf('stress').filter((w) => w.datum >= ab && w.datum <= heute())
  const klausurTage = useLiveQuery(async () => {
    const eigene = (await db.klausuren.toArray()).map((k) => k.datum)
    const kalender = (await db.termine.toArray()).filter((t) => istKlausurTermin(t.titel)).map((t) => tagVon(t.start))
    return new Set([...eigene, ...kalender])
  }, [])
  if (stress.length < 7) return null

  const proTag = WOCHENTAGE.map((name, i) => {
    const m = mittel(stress.filter((w) => wochentag(w.datum) === i).map((w) => w.wert))
    return { name, wert: m === null ? undefined : Math.round(m) }
  })
  const werteWo = (passt: (tag: string) => boolean) => stress.filter((w) => passt(w.datum)).map((w) => w.wert)
  const klausur = (tag: string) => klausurTage?.has(tag) ?? false
  const davor = (tag: string) => !klausur(tag) && klausur(tagPlus(tag, 1))
  const hatKlausuren = stress.some((w) => klausur(w.datum) || davor(w.datum))

  return (
    <Karte titel="Stress-Muster" akzent={FARBE}>
      <p className="mb-1 text-[13px] text-grau">Ø Stress je Wochentag, letzte 8 Wochen</p>
      <div className="h-36">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={proTag} margin={{ top: 18, right: 4, left: 4, bottom: 0 }}>
            <XAxis dataKey="name" interval={0} {...achse} />
            <YAxis domain={[0, 'dataMax']} hide />
            <Bar dataKey="wert" fill={FARBE} radius={5} maxBarSize={28} isAnimationActive={false}>
              <LabelList dataKey="wert" position="top" fill="#8e8e93" fontSize={11} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 space-y-2">
        <Vergleich
          gruppen={[
            { name: 'Schultage (Mo–Fr)', werte: werteWo((t) => wochentag(t) < 5) },
            { name: 'Wochenende', werte: werteWo((t) => wochentag(t) >= 5) },
          ]}
        />
        {hatKlausuren && (
          <Vergleich
            gruppen={[
              { name: 'Klausurtage', werte: werteWo(klausur) },
              { name: 'Tag davor', werte: werteWo(davor) },
              { name: 'Andere Tage', werte: werteWo((t) => !klausur(t) && !davor(t)) },
            ]}
          />
        )}
      </div>
      <p className="mb-1 mt-4 text-[13px] text-grau">Verlauf</p>
      <div className="h-24">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={stress} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
            <XAxis dataKey="datum" tickFormatter={(t) => kurzDatum(String(t)).replace(/^\w+\.,\s*/, '')} minTickGap={40} {...achse} />
            <YAxis domain={['dataMin - 3', 'dataMax + 3']} tickCount={3} allowDecimals={false} {...achse} width={44} />
            <Tooltip contentStyle={tooltipStil} formatter={(v) => [zahl(Number(v), 0), 'Ø Stress']} labelFormatter={(t) => kurzDatum(String(t))} />
            <Line type="monotone" dataKey="wert" stroke={FARBE} strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[12px] leading-snug text-grau">Garmin liefert nur den Tagesschnitt, Uhrzeiten gibt es nicht.</p>
    </Karte>
  )
}
