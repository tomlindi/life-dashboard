// Schlafindex im Verlauf: dein eigener Index (und, wenn du ihn einträgst, der Garmin Sleep Score) über Wochen und Monate.
// Die Nächte kommen aus Apple Health, der Index wird für jede Nacht mit schlafIndex() neu berechnet.
import { useMemo, useState } from 'react'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Schlaf } from '../../core/db'
import { heute, tagPlus } from '../../core/datum'
import { kurzDatum, mittel, zahl } from '../../core/format'
import { schlafIndex, type Nacht } from '../../core/health'
import Karte from '../../core/ui/Karte'
import { ZeitraumWahl, zeitraumAb, type ZeitraumLabel } from '../../core/ui/Zeitraum'

const FARBE = '#5e5ce6'
const GARMIN = '#64d2ff'
const achse = { tick: { fill: '#8e8e93', fontSize: 11 }, axisLine: false, tickLine: false } as const
const tooltipStil = { background: 'var(--color-hinweis)', border: 'none', borderRadius: 12, color: 'var(--color-text)', fontSize: 13 }

/** Anzahl Tage von einem Tag bis zu einem anderen ("JJJJ-MM-TT"). */
const tageZwischen = (von: string, bis: string) => Math.round((Date.parse(bis + 'T12:00:00') - Date.parse(von + 'T12:00:00')) / 86400000)

export default function IndexVerlauf({ naechte, schlaf, ziel }: { naechte: Nacht[]; schlaf: Schlaf[]; ziel: number }) {
  const [zeitraum, setZeitraum] = useState<ZeitraumLabel>('1M')
  const ab = zeitraumAb(zeitraum)

  // Index für jede Nacht, älteste zuerst; Garmin-Wert dazu, falls eingetragen
  const alle = useMemo(() => {
    const garmin = new Map(schlaf.map((s) => [s.datum, s.garminScore]))
    return [...naechte]
      .sort((a, b) => a.datum.localeCompare(b.datum))
      .map((n) => ({ datum: n.datum, index: schlafIndex(n, ziel, naechte).wert, garmin: garmin.get(n.datum) }))
  }, [naechte, schlaf, ziel])
  if (alle.length === 0) return null

  const imZeitraum = alle.filter((n) => n.datum >= ab)
  const erster = imZeitraum[0]
  const daten = imZeitraum.map((n) => ({ ...n, x: tageZwischen(erster.datum, n.datum) }))
  const hatGarmin = daten.some((d) => d.garmin !== undefined)

  // Wochenvergleich über alle Daten, unabhängig vom gewählten Zeitraum
  const schnitt = (von: string, bis: string) => mittel(alle.filter((n) => n.datum >= von && n.datum <= bis).map((n) => n.index))
  const diese = schnitt(tagPlus(heute(), -6), heute())
  const davor = schnitt(tagPlus(heute(), -13), tagPlus(heute(), -7))
  const text = (w: number | null) => (w === null ? '–' : zahl(w, 0))

  // Bei vielen Nächten nur die dünne Linie; ab gut einem halben Jahr Monat + Jahr an der x-Achse
  const spanne = daten[daten.length - 1]?.x ?? 0
  const mitPunkten = daten.length <= 60
  const xTicks = spanne > 200 ? [0, 1, 2, 3].map((i) => Math.round((spanne * i) / 3)) : undefined
  const xText = (x: number) => {
    const tag = tagPlus(erster.datum, x)
    return spanne > 200 ? new Date(tag + 'T12:00:00').toLocaleDateString('de-DE', { month: 'short', year: '2-digit' }) : kurzDatum(tag).replace(/^\w+\.,\s*/, '')
  }

  return (
    <Karte titel="Schlafindex im Verlauf" akzent={FARBE}>
      <ZeitraumWahl wert={zeitraum} onWahl={setZeitraum} />
      <p className="mb-2 text-[13px] text-grau">
        Letzte 7 Tage Ø <b className="text-text">{text(diese)}</b> · Woche davor Ø <b className="text-text">{text(davor)}</b>
      </p>

      {daten.length >= 2 ? (
        <>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={daten} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <XAxis
                  dataKey="x"
                  type="number"
                  domain={['dataMin', 'dataMax']}
                  tickCount={4}
                  ticks={xTicks}
                  allowDecimals={false}
                  tickFormatter={(x) => xText(Number(x))}
                  {...achse}
                />
                <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} {...achse} width={40} />
                <Tooltip
                  contentStyle={tooltipStil}
                  formatter={(v, name) => [zahl(Number(v), 0), name]}
                  labelFormatter={(_, p) => (p?.[0]?.payload?.datum ? kurzDatum(p[0].payload.datum) : '')}
                />
                <Line
                  type="linear"
                  dataKey="index"
                  name="Eigener Index"
                  stroke={FARBE}
                  strokeWidth={2.5}
                  dot={mitPunkten ? { r: 2.5, fill: FARBE, strokeWidth: 0 } : false}
                  activeDot={{ r: 4 }}
                />
                {hatGarmin && (
                  <Line
                    type="linear"
                    dataKey="garmin"
                    name="Garmin"
                    stroke={GARMIN}
                    strokeWidth={2}
                    connectNulls
                    dot={mitPunkten ? { r: 2.5, fill: GARMIN, strokeWidth: 0 } : false}
                    activeDot={{ r: 4 }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
          {hatGarmin && (
            <div className="mt-2 flex gap-4 text-[12px] text-grau">
              <span className="flex items-center gap-1.5">
                <span className="h-[3px] w-4 rounded-full" style={{ background: FARBE }} /> Eigener Index
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-[3px] w-4 rounded-full" style={{ background: GARMIN }} /> Garmin Sleep Score
              </span>
            </div>
          )}
        </>
      ) : (
        <p className="text-[14px] text-grau">Zu wenige Nächte in diesem Zeitraum. Wähl einen größeren Zeitraum.</p>
      )}
    </Karte>
  )
}
