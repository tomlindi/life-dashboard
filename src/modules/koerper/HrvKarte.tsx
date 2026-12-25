// Karte "HRV" auf Körper: Verlauf der Herzfrequenzvariabilität mit deinem Normalbereich von Garmin (Band im Diagramm)
// und einem Satz dazu, ob die letzte Nacht normal, niedrig oder hoch war. Ohne HRV-Werte erscheint die Karte nicht.
import { useState } from 'react'
import { Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { heute, tagPlus } from '../../core/datum'
import { kurzDatum, zahl } from '../../core/format'
import { useHealthVerlauf } from '../../core/healthDaten'
import Karte from '../../core/ui/Karte'
import { ZeitraumWahl, zeitraumAb, type ZeitraumLabel } from '../../core/ui/Zeitraum'

const FARBE = '#BF5AF2'
const achse = { tick: { fill: '#8e8e93', fontSize: 11 }, axisLine: false, tickLine: false } as const
const tooltipStil = { background: 'var(--color-hinweis)', border: 'none', borderRadius: 12, color: 'var(--color-text)', fontSize: 13 }
const tageZwischen = (von: string, bis: string) => Math.round((Date.parse(bis + 'T12:00:00') - Date.parse(von + 'T12:00:00')) / 86400000)

export default function HrvKarte() {
  const [zeitraum, setZeitraum] = useState<ZeitraumLabel>('3M')
  const hrv = useHealthVerlauf('hrv')
  const unten = useHealthVerlauf('hrvNormUnten')
  const oben = useHealthVerlauf('hrvNormOben')
  const letzter = hrv.at(-1)
  if (!letzter) return null

  // Neuester Normalbereich (bis zum Tag des letzten Werts)
  const normUnten = unten.filter((w) => w.datum <= letzter.datum).at(-1)?.wert
  const normOben = oben.filter((w) => w.datum <= letzter.datum).at(-1)?.wert
  const norm = normUnten !== undefined && normOben !== undefined ? ([normUnten, normOben] as const) : null

  const lage = !norm
    ? null
    : letzter.wert < norm[0]
      ? { text: 'unter dem Normalbereich', farbe: '#FF9F0A' }
      : letzter.wert > norm[1]
        ? { text: 'über dem Normalbereich', farbe: '#0A84FF' }
        : { text: 'im Normalbereich', farbe: '#30D158' }

  const imZeitraum = hrv.filter((w) => w.datum >= zeitraumAb(zeitraum))
  const erster = imZeitraum[0]
  const daten = imZeitraum.map((w) => ({ ...w, x: tageZwischen(erster.datum, w.datum) }))

  return (
    <Karte titel="Herzfrequenzvariabilität (HRV)" akzent={FARBE}>
      <p className="mb-3 text-[15px] font-semibold" style={{ color: lage?.farbe }}>
        {letzter.datum === heute() ? 'Letzte Nacht' : kurzDatum(letzter.datum)} {zahl(letzter.wert, 0)} ms
        {lage && norm && ` · ${lage.text} (${zahl(norm[0], 0)}–${zahl(norm[1], 0)})`}
      </p>
      <ZeitraumWahl wert={zeitraum} onWahl={setZeitraum} />
      {daten.length >= 2 ? (
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={daten} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              {norm && <ReferenceArea y1={norm[0]} y2={norm[1]} fill="#30D158" fillOpacity={0.14} strokeOpacity={0} />}
              <XAxis
                dataKey="x"
                type="number"
                domain={['dataMin', 'dataMax']}
                tickCount={4}
                tickFormatter={(x) => kurzDatum(tagPlus(erster.datum, Number(x))).replace(/^\w+\.,\s*/, '')}
                {...achse}
              />
              <YAxis
                domain={[(min: number) => Math.floor(Math.min(min, norm?.[0] ?? min) - 3), (max: number) => Math.ceil(Math.max(max, norm?.[1] ?? max) + 3)]}
                {...achse}
                width={44}
              />
              <Tooltip
                contentStyle={tooltipStil}
                formatter={(v) => [`${zahl(Number(v), 0)} ms`, 'HRV']}
                labelFormatter={(_, p) => (p?.[0]?.payload?.datum ? kurzDatum(p[0].payload.datum) : '')}
              />
              <Line type="monotone" dataKey="wert" stroke={FARBE} strokeWidth={2.5} dot={daten.length <= 40 ? { r: 2.5, fill: FARBE } : false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-[14px] text-grau">Zu wenige Werte in diesem Zeitraum für ein Diagramm.</p>
      )}
      {norm && <p className="mt-2 text-[12px] leading-snug text-grau">Grünes Band: dein aktueller Normalbereich laut Garmin.</p>}
    </Karte>
  )
}
